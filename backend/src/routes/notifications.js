const express = require('express');
const { sql, poolPromise } = require('../config/db');
const {
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireAdmin
} = require('../middlewares/auth');
const { recordAuditLog } = require('../utils/auditLogger');

const router = express.Router();
const adminRouter = express.Router();

let cachedHasNgayDoc = null;

async function hasNgayDocColumn(pool) {
  if (cachedHasNgayDoc !== null) return cachedHasNgayDoc;
  try {
    const check = await pool.request().query(`
      SELECT COL_LENGTH('THONG_BAO', 'ngay_doc') AS col_len
    `);
    cachedHasNgayDoc = check.recordset[0]?.col_len != null;
  } catch (_) {
    cachedHasNgayDoc = false;
  }
  return cachedHasNgayDoc;
}

/**
 * GET /api/notifications
 * Lấy danh sách thông báo in-app của người dùng hiện tại (UC9.1 / UC-D01)
 * Query: ?unreadOnly=true&category=moderation|interaction|system&limit=20&page=1
 */
router.get(
  '/',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  async (req, res, next) => {
    try {
      const maNguoiDung = req.currentUser.ma_nguoi_dung;
      const unreadOnly = req.query.unreadOnly === 'true';
      const category = String(req.query.category || '').trim().toLowerCase();
      const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
      const page = Math.max(Number(req.query.page) || 1, 1);
      const offset = (page - 1) * limit;

      const pool = await poolPromise;
      const includeNgayDoc = await hasNgayDocColumn(pool);

      const conditions = ['ma_nguoi_dung = @ma_nguoi_dung'];
      if (unreadOnly) {
        conditions.push('da_doc = 0');
      }

      if (category === 'moderation') {
        conditions.push(
          "loai_thong_bao IN ('approved', 'rejected', 'document_approved', 'document_rejected', 'reported_hidden', 'report_resolved', 'new_document_pending')"
        );
      } else if (category === 'interaction') {
        conditions.push("loai_thong_bao IN ('new_comment', 'comment_reply', 'new_rating')");
      } else if (category === 'system') {
        conditions.push(
          "loai_thong_bao IN ('admin_announcement', 'system_broadcast', 'system', 'feedback_reply', 'new_feedback')"
        );
      }

      const whereClause = `WHERE ${conditions.join(' AND ')}`;
      const ngayDocSelect = includeNgayDoc ? ', ngay_doc' : '';

      const query = `
        SELECT
          ma_thong_bao,
          ma_nguoi_dung,
          loai_thong_bao,
          tieu_de,
          noi_dung,
          loai_tham_chieu,
          ma_tham_chieu,
          da_doc,
          ngay_tao${ngayDocSelect}
        FROM THONG_BAO
        ${whereClause}
        ORDER BY ngay_tao DESC, ma_thong_bao DESC
        OFFSET @offset ROWS
        FETCH NEXT @limit ROWS ONLY;

        SELECT COUNT(*) AS total_filtered
        FROM THONG_BAO
        ${whereClause};

        SELECT COUNT(*) AS total_unread
        FROM THONG_BAO
        WHERE ma_nguoi_dung = @ma_nguoi_dung AND da_doc = 0;
      `;

      const result = await pool.request()
        .input('ma_nguoi_dung', sql.Int, maNguoiDung)
        .input('offset', sql.Int, offset)
        .input('limit', sql.Int, limit)
        .query(query);

      const items = result.recordsets[0] || [];
      const total = result.recordsets[1]?.[0]?.total_filtered || 0;
      const totalUnread = result.recordsets[2]?.[0]?.total_unread || 0;

      res.json({
        items,
        page,
        limit,
        total,
        has_more: offset + items.length < total,
        unread_count: totalUnread
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/notifications/unread-count
 * Lấy số lượng thông báo chưa đọc (UC9.1 / UC-D02)
 */
router.get(
  '/unread-count',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  async (req, res, next) => {
    try {
      const maNguoiDung = req.currentUser.ma_nguoi_dung;
      const pool = await poolPromise;

      const result = await pool.request()
        .input('ma_nguoi_dung', sql.Int, maNguoiDung)
        .query(`
          SELECT COUNT(*) AS unread_count
          FROM THONG_BAO
          WHERE ma_nguoi_dung = @ma_nguoi_dung AND da_doc = 0
        `);

      const unreadCount = result.recordset[0]?.unread_count || 0;

      res.json({
        unread_count: unreadCount
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PATCH /api/notifications/read-all
 * Đánh dấu tất cả thông báo của người dùng là đã đọc (UC9.1 / UC-D03)
 * Đặt trước /:id/read để tránh xung đột route param.
 */
router.patch(
  '/read-all',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  async (req, res, next) => {
    try {
      const maNguoiDung = req.currentUser.ma_nguoi_dung;
      const pool = await poolPromise;
      const includeNgayDoc = await hasNgayDocColumn(pool);

      const setClause = includeNgayDoc
        ? 'da_doc = 1, ngay_doc = COALESCE(ngay_doc, SYSUTCDATETIME())'
        : 'da_doc = 1';

      const result = await pool.request()
        .input('ma_nguoi_dung', sql.Int, maNguoiDung)
        .query(`
          UPDATE THONG_BAO
          SET ${setClause}
          WHERE ma_nguoi_dung = @ma_nguoi_dung AND da_doc = 0;
        `);

      res.json({
        message: 'Đã đánh dấu tất cả thông báo là đã đọc',
        updated_count: result.rowsAffected[0] || 0,
        unread_count: 0
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PATCH /api/notifications/:id/read
 * Đánh dấu 1 thông báo cụ thể là đã đọc (UC9.2 / UC-D03)
 */
router.patch(
  '/:id/read',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  async (req, res, next) => {
    try {
      const maThongBao = Number(req.params.id);
      const maNguoiDung = req.currentUser.ma_nguoi_dung;

      if (!Number.isInteger(maThongBao) || maThongBao <= 0) {
        return res.status(400).json({ message: 'ma_thong_bao không hợp lệ' });
      }

      const pool = await poolPromise;
      const includeNgayDoc = await hasNgayDocColumn(pool);
      const setClause = includeNgayDoc
        ? 'da_doc = 1, ngay_doc = COALESCE(ngay_doc, SYSUTCDATETIME())'
        : 'da_doc = 1';

      const result = await pool.request()
        .input('ma_thong_bao', sql.Int, maThongBao)
        .input('ma_nguoi_dung', sql.Int, maNguoiDung)
        .query(`
          UPDATE THONG_BAO
          SET ${setClause}
          OUTPUT INSERTED.*
          WHERE ma_thong_bao = @ma_thong_bao AND ma_nguoi_dung = @ma_nguoi_dung;

          SELECT COUNT(*) AS unread_count
          FROM THONG_BAO
          WHERE ma_nguoi_dung = @ma_nguoi_dung AND da_doc = 0;
        `);

      const updatedItem = result.recordsets[0]?.[0];
      if (!updatedItem) {
        return res.status(404).json({ message: 'Không tìm thấy thông báo hoặc bạn không có quyền' });
      }

      res.json({
        message: 'Đã đánh dấu thông báo là đã đọc',
        item: updatedItem,
        unread_count: result.recordsets[1]?.[0]?.unread_count || 0
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * Handler dùng chung cho Broadcast thông báo toàn hệ thống / theo trường (UC9.3 / UC-D16, UC-D17)
 * Gắn vào cả:
 *   POST /api/notifications/admin/broadcast
 *   POST /api/admin/notifications/broadcast
 */
async function handleAdminBroadcast(req, res, next) {
  try {
    const tieuDe = String(req.body?.tieu_de || '').trim();
    const noiDung = String(req.body?.noi_dung || '').trim();
    const loaiThongBao = String(req.body?.loai_thong_bao || 'system_broadcast').trim() || 'system_broadcast';
    const loaiThamChieu = String(req.body?.loai_tham_chieu || 'none').trim() || 'none';
    const rawRefId = req.body?.ma_tham_chieu;
    const rawSchoolId = req.body?.ma_truong;

    const maThamChieu = rawRefId !== null && rawRefId !== undefined && rawRefId !== ''
      ? Number(rawRefId)
      : null;
    const maTruong = rawSchoolId !== null && rawSchoolId !== undefined && rawSchoolId !== ''
      ? Number(rawSchoolId)
      : null;

    if (!tieuDe || !noiDung) {
      return res.status(400).json({ message: 'Vui lòng cung cấp đầy đủ tiêu đề và nội dung thông báo' });
    }

    if (maTruong !== null && (!Number.isInteger(maTruong) || maTruong <= 0)) {
      return res.status(400).json({ message: 'ma_truong không hợp lệ' });
    }

    if (maThamChieu !== null && (!Number.isInteger(maThamChieu) || maThamChieu <= 0)) {
      return res.status(400).json({ message: 'ma_tham_chieu không hợp lệ' });
    }

    const pool = await poolPromise;

    let schoolName = null;
    if (maTruong !== null) {
      const schoolRes = await pool.request()
        .input('ma_truong', sql.Int, maTruong)
        .query('SELECT ten_truong FROM TRUONG_HOC WHERE ma_truong = @ma_truong');
      if (!schoolRes.recordset[0]) {
        return res.status(404).json({ message: 'Không tìm thấy trường học đã chọn' });
      }
      schoolName = schoolRes.recordset[0].ten_truong;
    }

    const insertRequest = pool.request()
      .input('loai_thong_bao', sql.VarChar(50), loaiThongBao)
      .input('tieu_de', sql.NVarChar(255), tieuDe)
      .input('noi_dung', sql.NVarChar(sql.MAX), noiDung)
      .input('loai_tham_chieu', sql.VarChar(50), loaiThamChieu)
      .input('ma_tham_chieu', sql.Int, maThamChieu);

    let schoolFilter = '';
    if (maTruong !== null) {
      insertRequest.input('ma_truong', sql.Int, maTruong);
      schoolFilter = ' AND nd.ma_truong = @ma_truong';
    }

    const insertResult = await insertRequest.query(`
      INSERT INTO THONG_BAO (
        ma_nguoi_dung,
        loai_thong_bao,
        tieu_de,
        noi_dung,
        loai_tham_chieu,
        ma_tham_chieu,
        da_doc,
        ngay_tao
      )
      SELECT
        nd.ma_nguoi_dung,
        @loai_thong_bao,
        @tieu_de,
        @noi_dung,
        @loai_tham_chieu,
        @ma_tham_chieu,
        0,
        SYSUTCDATETIME()
      FROM NGUOI_DUNG nd
      WHERE nd.trang_thai_tai_khoan = 'active'${schoolFilter};
    `);

    const affectedCount = insertResult.rowsAffected[0] || 0;

    // Ghi Audit Log (UC9.3 bước 7 / UC-D20)
    await recordAuditLog({
      ma_nguoi_thuc_hien: req.currentUser.ma_nguoi_dung,
      hanh_dong: 'SEND_GLOBAL_NOTIFICATION',
      loai_thuc_the: 'thong_bao',
      ma_thuc_the: maTruong,
      chi_tiet: `Phát thông báo "${tieuDe}" tới ${affectedCount} người dùng${schoolName ? ` (${schoolName})` : ' (Toàn hệ thống)'}`,
      ip_address: req.ip || req.socket?.remoteAddress
    });

    res.status(201).json({
      message: `Gửi thông báo thành công tới ${affectedCount} người dùng`,
      affected_users: affectedCount
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Handler lấy lịch sử các đợt phát thông báo hệ thống gần đây cho Admin
 */
async function handleBroadcastHistory(req, res, next) {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const pool = await poolPromise;

    const result = await pool.request()
      .input('limit', sql.Int, limit)
      .query(`
        SELECT TOP (@limit)
          nk.ma_nhat_ky,
          nk.hanh_dong,
          nk.chi_tiet,
          nk.ngay_tao,
          u.ho_ten AS ho_ten_admin,
          u.email AS email_admin
        FROM NHAT_KY_KIEM_TOAN nk
        JOIN NGUOI_DUNG u ON nk.ma_nguoi_thuc_hien = u.ma_nguoi_dung
        WHERE nk.hanh_dong = 'SEND_GLOBAL_NOTIFICATION'
        ORDER BY nk.ngay_tao DESC;
      `);

    res.json({ items: result.recordset || [] });
  } catch (err) {
    next(err);
  }
}

router.post('/admin/broadcast', requireFirebaseAuth, loadDbUser, requireAdmin, handleAdminBroadcast);
router.get('/admin/broadcast-history', requireFirebaseAuth, loadDbUser, requireAdmin, handleBroadcastHistory);

adminRouter.post('/broadcast', requireFirebaseAuth, loadDbUser, requireAdmin, handleAdminBroadcast);
adminRouter.get('/broadcast-history', requireFirebaseAuth, loadDbUser, requireAdmin, handleBroadcastHistory);

router.adminRouter = adminRouter;
module.exports = router;
