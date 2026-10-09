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
 * Sinh viên gửi phản hồi/góp ý (chọn loại vấn đề, mô tả, đính kèm ảnh)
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
      const { loai_van_de, tieu_de, mo_ta } = req.body;

      if (!loai_van_de || !mo_ta) {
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
        .input('loai_van_de', sql.NVarChar(100), loai_van_de)
        .input('tieu_de', sql.NVarChar(255), tieu_de || null)
        .input('mo_ta', sql.NVarChar(sql.MAX), mo_ta)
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

      res.status(201).json({
        message: 'Gửi góp ý/phản hồi thành công! Cảm ơn đóng góp của bạn.',
        item: feedback
      });
    } catch (err) {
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
 * Admin xem toàn bộ góp ý, lọc theo trạng thái
 */
router.get(
  '/admin',
  requireFirebaseAuth,
  loadDbUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const { status } = req.query;
      const pool = await poolPromise;

      let whereClause = '';
      if (status) {
        whereClause = 'WHERE gy.trang_thai = @status';
      }

      const request = pool.request();
      if (status) {
        request.input('status', sql.VarChar(30), status);
      }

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
      const { trang_thai, phan_hoi_admin } = req.body;
      const maAdmin = req.currentUser.ma_nguoi_dung;

      if (!maGopY) {
        return res.status(400).json({ message: 'ma_gop_y không hợp lệ' });
      }

      const pool = await poolPromise;
      const result = await pool.request()
        .input('ma_gop_y', sql.Int, maGopY)
        .input('trang_thai', sql.VarChar(30), trang_thai || 'resolved')
        .input('phan_hoi_admin', sql.NVarChar(sql.MAX), phan_hoi_admin || null)
        .input('ma_admin', sql.Int, maAdmin)
        .query(`
          UPDATE GOP_Y
          SET 
            trang_thai = @trang_thai,
            phan_hoi_admin = @phan_hoi_admin,
            ma_nguoi_phan_hoi = @ma_admin,
            ngay_cap_nhat = SYSUTCDATETIME(),
            ngay_xu_ly = SYSUTCDATETIME()
          OUTPUT INSERTED.*
          WHERE ma_gop_y = @ma_gop_y;
        `);

      const updated = result.recordset[0];
      if (!updated) {
        return res.status(404).json({ message: 'Không tìm thấy bản ghi góp ý' });
      }

      // Tự động tạo thông báo gửi đến sinh viên rằng góp ý đã được phản hồi
      await pool.request()
        .input('ma_nguoi_dung', sql.Int, updated.ma_nguoi_dung)
        .input('tieu_de', sql.NVarChar(255), 'Phản hồi góp ý của bạn')
        .input('noi_dung', sql.NVarChar(sql.MAX), `Góp ý "${updated.tieu_de || updated.loai_van_de}" đã được Admin xử lý: ${phan_hoi_admin || 'Cảm ơn đóng góp của bạn!'}`)
        .input('ma_tham_chieu', sql.Int, maGopY)
        .query(`
          INSERT INTO THONG_BAO (
            ma_nguoi_dung, loai_thong_bao, tieu_de, noi_dung, loai_tham_chieu, ma_tham_chieu, da_doc
          )
          VALUES (
            @ma_nguoi_dung, 'feedback_reply', @tieu_de, @noi_dung, 'gop_y', @ma_tham_chieu, 0
          );
        `);

      // Ghi Audit Log
      await recordAuditLog({
        ma_nguoi_thuc_hien: maAdmin,
        hanh_dong: 'RESOLVE_FEEDBACK',
        loai_thuc_the: 'gop_y',
        ma_thuc_the: maGopY,
        chi_tiet: `Cập nhật trạng thái góp ý #${maGopY} sang ${trang_thai}. Phản hồi: ${phan_hoi_admin || ''}`,
        ip_address: req.ip || req.connection.remoteAddress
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

module.exports = router;