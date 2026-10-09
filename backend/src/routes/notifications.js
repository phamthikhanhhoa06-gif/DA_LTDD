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

/**
 * GET /api/notifications
 * Lấy danh sách thông báo in-app của người dùng hiện tại
 * Query: ?unreadOnly=true&limit=50&page=1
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
      const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
      const page = Math.max(Number(req.query.page) || 1, 1);
      const offset = (page - 1) * limit;

      const pool = await poolPromise;

      let whereClause = 'WHERE ma_nguoi_dung = @ma_nguoi_dung';
      if (unreadOnly) {
        whereClause += ' AND da_doc = 0';
      }

      // Query danh sách và tổng số lượng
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
          ngay_tao,
          ngay_doc
        FROM THONG_BAO
        ${whereClause}
        ORDER BY ngay_tao DESC
        OFFSET @offset ROWS
        FETCH NEXT @limit ROWS ONLY;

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
      const totalUnread = result.recordsets[1]?.[0]?.total_unread || 0;

      res.json({
        items,
        page,
        limit,
        unread_count: totalUnread
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/notifications/unread-count
 * Lấy số lượng thông báo chưa đọc (dùng cho Badge trên icon chuông và bottom nav bar)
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
 * PATCH /api/notifications/:id/read
 * Đánh dấu 1 thông báo cụ thể là đã đọc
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

      if (!maThongBao) {
        return res.status(400).json({ message: 'ma_thong_bao không hợp lệ' });
      }

      const pool = await poolPromise;
      const result = await pool.request()
        .input('ma_thong_bao', sql.Int, maThongBao)
        .input('ma_nguoi_dung', sql.Int, maNguoiDung)
        .query(`
          UPDATE THONG_BAO
          SET da_doc = 1,
              ngay_doc = COALESCE(ngay_doc, SYSUTCDATETIME())
          OUTPUT INSERTED.*
          WHERE ma_thong_bao = @ma_thong_bao AND ma_nguoi_dung = @ma_nguoi_dung;
        `);

      if (!result.recordset[0]) {
        return res.status(404).json({ message: 'Không tìm thấy thông báo hoặc bạn không có quyền' });
      }

      res.json({
        message: 'Đã đánh dấu thông báo là đã đọc',
        item: result.recordset[0]
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PATCH /api/notifications/read-all
 * Đánh dấu tất cả thông báo của người dùng là đã đọc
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

      await pool.request()
        .input('ma_nguoi_dung', sql.Int, maNguoiDung)
        .query(`
          UPDATE THONG_BAO
          SET da_doc = 1,
              ngay_doc = COALESCE(ngay_doc, SYSUTCDATETIME())
          WHERE ma_nguoi_dung = @ma_nguoi_dung AND da_doc = 0;
        `);

      res.json({
        message: 'Đã đánh dấu tất cả thông báo là đã đọc'
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/notifications/admin/broadcast
 * Admin phát thông báo in-app tới toàn bộ người dùng (hoặc người dùng trong 1 trường)
 */
router.post(
  '/admin/broadcast',
  requireFirebaseAuth,
  loadDbUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const {
        tieu_de,
        noi_dung,
        loai_thong_bao = 'admin_announcement',
        loai_tham_chieu = 'none',
        ma_tham_chieu = null,
        ma_truong = null
      } = req.body;

      if (!tieu_de || !noi_dung) {
        return res.status(400).json({ message: 'Vui lòng cung cấp tiêu đề và nội dung thông báo' });
      }

      const pool = await poolPromise;

      // Tạo câu lệnh chèn hàng loạt cho tất cả người dùng thỏa mãn
      let targetUserSql = 'SELECT ma_nguoi_dung FROM NGUOI_DUNG WHERE trang_thai_tai_khoan = \'active\'';
      if (ma_truong) {
        targetUserSql += ` AND ma_truong = ${Number(ma_truong)}`;
      }

      const insertQuery = `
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
        FROM (${targetUserSql}) nd;
      `;

      const insertResult = await pool.request()
        .input('loai_thong_bao', sql.VarChar(50), loai_thong_bao)
        .input('tieu_de', sql.NVarChar(255), tieu_de)
        .input('noi_dung', sql.NVarChar(sql.MAX), noi_dung)
        .input('loai_tham_chieu', sql.VarChar(50), loai_tham_chieu)
        .input('ma_tham_chieu', sql.Int, ma_tham_chieu ? Number(ma_tham_chieu) : null)
        .query(insertQuery);

      const affectedCount = insertResult.rowsAffected[0] || 0;

      // Ghi Audit Log cho hành động broadcast này
      await recordAuditLog({
        ma_nguoi_thuc_hien: req.currentUser.ma_nguoi_dung,
        hanh_dong: 'SEND_GLOBAL_NOTIFICATION',
        loai_thuc_the: 'thong_bao',
        ma_thuc_the: null,
        chi_tiet: `Phát thông báo "${tieu_de}" tới ${affectedCount} người dùng${ma_truong ? ` (Trường #${ma_truong})` : ''}`,
        ip_address: req.ip || req.connection.remoteAddress
      });

      res.status(201).json({
        message: `Đã phát thông báo thành công tới ${affectedCount} người dùng`,
        affected_users: affectedCount
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;