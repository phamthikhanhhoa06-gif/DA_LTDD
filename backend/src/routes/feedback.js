const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { sql, poolPromise } = require('../config/db');
const {
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireAdmin
} = require('../middlewares/auth');
const { recordAuditLog } = require('../utils/auditLogger');

const router = express.Router();

const VALID_FEEDBACK_STATUSES = ['pending', 'processing', 'resolved', 'closed'];

let cachedHasNgayXuLy = null;

async function hasNgayXuLyColumn(pool) {
  if (cachedHasNgayXuLy !== null) return cachedHasNgayXuLy;
  try {
    const check = await pool.request().query(`
      SELECT COL_LENGTH('GOP_Y', 'ngay_xu_ly') AS col_len
    `);
    cachedHasNgayXuLy = check.recordset[0]?.col_len != null;
  } catch (_) {
    cachedHasNgayXuLy = false;
  }
  return cachedHasNgayXuLy;
}

// Cấu hình thư mục lưu ảnh đính kèm phản hồi
const feedbackUploadDir = path.resolve(__dirname, '../../uploads/feedback');
if (!fs.existsSync(feedbackUploadDir)) {
  fs.mkdirSync(feedbackUploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, feedbackUploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueSuffix = `${Date.now()}_${Math.round(Math.random() * 1e6)}`;
    cb(null, `feedback_${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Chỉ chấp nhận file ảnh (.jpg, .jpeg, .png, .webp)'));
    }
  }
});

/**
 * POST /api/feedback
 * Sinh viên gửi phản hồi/góp ý (UC-D05, UC-D06: chọn loại vấn đề, mô tả, đính kèm ảnh)
 */
router.post(
  '/',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  upload.single('image'),
  async (req, res, next) => {
    try {
      const maNguoiDung = req.currentUser.ma_nguoi_dung;
      const loaiVanDe = String(req.body?.loai_van_de || '').trim();
      const tieuDe = req.body?.tieu_de ? String(req.body.tieu_de).trim() : null;
      const moTa = String(req.body?.mo_ta || '').trim();

      if (!loaiVanDe || !moTa) {
        if (req.file) {
          fs.promises.unlink(req.file.path).catch(() => {});
        }
        return res.status(400).json({
          message: 'Vui lòng chọn loại vấn đề và nhập mô tả chi tiết'
        });
      }

      let linkHinhAnh = null;
      if (req.file) {
        linkHinhAnh = `/uploads/feedback/${req.file.filename}`;
      }

      const pool = await poolPromise;
      const result = await pool.request()
        .input('ma_nguoi_dung', sql.Int, maNguoiDung)
        .input('loai_van_de', sql.NVarChar(100), loaiVanDe)
        .input('tieu_de', sql.NVarChar(255), tieuDe)
        .input('mo_ta', sql.NVarChar(sql.MAX), moTa)
        .input('link_hinh_anh', sql.NVarChar(1000), linkHinhAnh)
        .query(`
          INSERT INTO GOP_Y (
            ma_nguoi_dung,
            loai_van_de,
            tieu_de,
            mo_ta,
            link_hinh_anh,
            trang_thai,
            ngay_tao,
            ngay_cap_nhat
          )
          OUTPUT INSERTED.*
          VALUES (
            @ma_nguoi_dung,
            @loai_van_de,
            @tieu_de,
            @mo_ta,
            @link_hinh_anh,
            'pending',
            SYSUTCDATETIME(),
            SYSUTCDATETIME()
          );
        `);

      const feedback = result.recordset[0];

      // Gửi thông báo cho Admin biết có góp ý mới từ sinh viên
      try {
        const adminsRes = await pool.request().query(`
          SELECT ma_nguoi_dung
          FROM NGUOI_DUNG
          WHERE vai_tro = 'admin' AND trang_thai_tai_khoan = 'active'
        `);
        const senderName = req.currentUser.ho_ten || req.currentUser.email || 'Sinh viên';
        for (const admin of adminsRes.recordset || []) {
          if (admin.ma_nguoi_dung !== maNguoiDung) {
            await pool.request()
              .input('ma_nguoi_dung', sql.Int, admin.ma_nguoi_dung)
              .input('tieu_de', sql.NVarChar(255), 'Góp ý mới từ sinh viên')
              .input(
                'noi_dung',
                sql.NVarChar(sql.MAX),
                `${senderName} vừa gửi góp ý (${loaiVanDe}): "${tieuDe || moTa.slice(0, 80)}"`
              )
              .input('ma_tham_chieu', sql.Int, Number(feedback.ma_gop_y))
              .query(`
                INSERT INTO THONG_BAO (
                  ma_nguoi_dung, loai_thong_bao, tieu_de, noi_dung, loai_tham_chieu, ma_tham_chieu, da_doc, ngay_tao
                )
                VALUES (
                  @ma_nguoi_dung, 'new_feedback', @tieu_de, @noi_dung, 'gop_y', @ma_tham_chieu, 0, SYSUTCDATETIME()
                );
              `);
          }
        }
      } catch (notifErr) {
        console.warn('[FEEDBACK] Không gửi được thông báo cho Admin:', notifErr.message);
      }

      res.status(201).json({
        message: 'Gửi góp ý/phản hồi thành công! Cảm ơn đóng góp của bạn.',
        item: feedback
      });
    } catch (err) {
      if (req.file) {
        fs.promises.unlink(req.file.path).catch(() => {});
      }
      next(err);
    }
  }
);

/**
 * GET /api/feedback/my
 * Sinh viên xem lại lịch sử các góp ý mình đã gửi
 */
router.get(
  '/my',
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
          SELECT
            gy.*,
            admin_u.ho_ten AS ten_nguoi_phan_hoi
          FROM GOP_Y gy
          LEFT JOIN NGUOI_DUNG admin_u ON gy.ma_nguoi_phan_hoi = admin_u.ma_nguoi_dung
          WHERE gy.ma_nguoi_dung = @ma_nguoi_dung
          ORDER BY gy.ngay_tao DESC;
        `);

      res.json({
        items: result.recordset
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/feedback/admin
 * Admin xem toàn bộ góp ý, lọc theo trạng thái & tìm kiếm
 */
router.get(
  '/admin',
  requireFirebaseAuth,
  loadDbUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const status = String(req.query.status || '').trim();
      const search = String(req.query.search || '').trim();
      const pool = await poolPromise;

      const conditions = [];
      const request = pool.request();

      if (status && VALID_FEEDBACK_STATUSES.includes(status)) {
        request.input('status', sql.VarChar(30), status);
        conditions.push('gy.trang_thai = @status');
      }

      if (search) {
        request.input('search', sql.NVarChar(255), `%${search}%`);
        conditions.push(
          '(gy.tieu_de LIKE @search OR gy.mo_ta LIKE @search OR gy.loai_van_de LIKE @search OR u.ho_ten LIKE @search OR u.email LIKE @search)'
        );
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const result = await request.query(`
        SELECT
          gy.*,
          u.email AS email_nguoi_gui,
          u.ho_ten AS ho_ten_nguoi_gui,
          th.ten_truong,
          admin_u.ho_ten AS ten_nguoi_phan_hoi
        FROM GOP_Y gy
        JOIN NGUOI_DUNG u ON gy.ma_nguoi_dung = u.ma_nguoi_dung
        LEFT JOIN TRUONG_HOC th ON u.ma_truong = th.ma_truong
        LEFT JOIN NGUOI_DUNG admin_u ON gy.ma_nguoi_phan_hoi = admin_u.ma_nguoi_dung
        ${whereClause}
        ORDER BY
          CASE WHEN gy.trang_thai = 'pending' THEN 0
               WHEN gy.trang_thai = 'processing' THEN 1
               ELSE 2 END,
          gy.ngay_tao DESC;

        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN trang_thai = 'pending' THEN 1 ELSE 0 END) AS pending,
          SUM(CASE WHEN trang_thai = 'processing' THEN 1 ELSE 0 END) AS processing,
          SUM(CASE WHEN trang_thai = 'resolved' THEN 1 ELSE 0 END) AS resolved,
          SUM(CASE WHEN trang_thai = 'closed' THEN 1 ELSE 0 END) AS closed
        FROM GOP_Y;
      `);

      res.json({
        items: result.recordsets[0] || [],
        stats: result.recordsets[1]?.[0] || { total: 0, pending: 0, processing: 0, resolved: 0, closed: 0 }
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PATCH /api/feedback/admin/:id
 * Admin xử lý và phản hồi góp ý
 */
router.patch(
  '/admin/:id',
  requireFirebaseAuth,
  loadDbUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const maGopY = Number(req.params.id);
      const trangThai = String(req.body?.trang_thai || 'resolved').trim();
      const phanHoiAdmin = req.body?.phan_hoi_admin ? String(req.body.phan_hoi_admin).trim() : null;
      const maAdmin = req.currentUser.ma_nguoi_dung;

      if (!Number.isInteger(maGopY) || maGopY <= 0) {
        return res.status(400).json({ message: 'ma_gop_y không hợp lệ' });
      }

      if (!VALID_FEEDBACK_STATUSES.includes(trangThai)) {
        return res.status(400).json({
          message: `trang_thai phải thuộc: ${VALID_FEEDBACK_STATUSES.join(', ')}`
        });
      }

      const pool = await poolPromise;
      const includeNgayXuLy = await hasNgayXuLyColumn(pool);
      const ngayXuLySql = includeNgayXuLy ? ', ngay_xu_ly = SYSUTCDATETIME()' : '';

      const result = await pool.request()
        .input('ma_gop_y', sql.Int, maGopY)
        .input('trang_thai', sql.VarChar(30), trangThai)
        .input('phan_hoi_admin', sql.NVarChar(sql.MAX), phanHoiAdmin)
        .input('ma_admin', sql.Int, maAdmin)
        .query(`
          UPDATE GOP_Y
          SET
            trang_thai = @trang_thai,
            phan_hoi_admin = @phan_hoi_admin,
            ma_nguoi_phan_hoi = @ma_admin,
            ngay_cap_nhat = SYSUTCDATETIME()${ngayXuLySql}
          OUTPUT INSERTED.*
          WHERE ma_gop_y = @ma_gop_y;
        `);

      const updated = result.recordset[0];
      if (!updated) {
        return res.status(404).json({ message: 'Không tìm thấy bản ghi góp ý' });
      }

      // Tự động tạo thông báo gửi đến sinh viên rằng góp ý đã được phản hồi (bọc try/catch an toàn)
      try {
        await pool.request()
          .input('ma_nguoi_dung', sql.Int, updated.ma_nguoi_dung)
          .input('tieu_de', sql.NVarChar(255), 'Phản hồi góp ý của bạn')
          .input(
            'noi_dung',
            sql.NVarChar(sql.MAX),
            `Góp ý "${updated.tieu_de || updated.loai_van_de}" đã được Admin cập nhật (${trangThai}): ${phanHoiAdmin || 'Cảm ơn đóng góp của bạn!'}`
          )
          .input('ma_tham_chieu', sql.Int, maGopY)
          .query(`
            INSERT INTO THONG_BAO (
              ma_nguoi_dung, loai_thong_bao, tieu_de, noi_dung, loai_tham_chieu, ma_tham_chieu, da_doc, ngay_tao
            )
            VALUES (
              @ma_nguoi_dung, 'feedback_reply', @tieu_de, @noi_dung, 'gop_y', @ma_tham_chieu, 0, SYSUTCDATETIME()
            );
          `);
      } catch (notifErr) {
        console.warn('[FEEDBACK] Không thể tạo thông báo phản hồi:', notifErr.message);
      }

      // Ghi Audit Log (UC11.3 / UC-D20)
      await recordAuditLog({
        ma_nguoi_thuc_hien: maAdmin,
        hanh_dong: 'RESOLVE_FEEDBACK',
        loai_thuc_the: 'gop_y',
        ma_thuc_the: maGopY,
        chi_tiet: `Cập nhật trạng thái góp ý #${maGopY} sang ${trangThai}${phanHoiAdmin ? `. Phản hồi: ${phanHoiAdmin}` : ''}`,
        ip_address: req.ip || req.socket?.remoteAddress
      });

      res.json({
        message: 'Đã cập nhật và phản hồi góp ý thành công',
        item: updated
      });
    } catch (err) {
      next(err);
    }
  }
);

// Error handler riêng cho Multer upload ảnh góp ý
router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'Ảnh đính kèm vượt quá giới hạn 5MB' });
    }
    return res.status(400).json({ message: err.message });
  }
  if (err?.message && err.message.includes('Chỉ chấp nhận file ảnh')) {
    return res.status(400).json({ message: err.message });
  }
  next(err);
});

module.exports = router;
