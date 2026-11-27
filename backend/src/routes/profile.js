const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const { sql, poolPromise } = require('../config/db');
const { auth: firebaseAuth } = require('../config/firebaseAdmin');

const {
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser
} = require('../middlewares/auth');

const router = express.Router();

// `server.js` exposes backend/uploads at /uploads. Keep avatar files there.
const uploadDir = path.join(__dirname, '../../uploads/avatars');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `${req.firebaseToken.uid}-${Date.now()}${ext}`);
  }
});
const allowedExt = ['.jpg', '.jpeg', '.png', '.webp', '.heic'];
const allowedMime = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'application/octet-stream'];

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mimeOk = allowedMime.includes(file.mimetype) || file.mimetype.startsWith('image/');
    const extOk = allowedExt.includes(ext);

    if (extOk && mimeOk) return cb(null, true);
    cb(new Error('Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP'));
  }
});

router.use(
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser
);

// GET /api/profile/me
router.get('/me', async (req, res, next) => {
  try {
    const pool = await poolPromise;
    const statsResult = await pool.request()
      .input('ma_nguoi_dung', sql.Int, req.currentUser.ma_nguoi_dung)
      .query(`
        SELECT
          COUNT(*) AS so_tai_lieu,
          COALESCE(SUM(luot_tai), 0) AS so_luot_tai,
          COALESCE(SUM(luot_xem), 0) AS so_luot_xem
        FROM TAI_LIEU
        WHERE ma_nguoi_dang = @ma_nguoi_dung
          AND da_xoa = 0;
      `);

    const stats = statsResult.recordset[0] || {};

    res.json({
      user: {
        ...req.currentUser,
        so_tai_lieu: Number(stats.so_tai_lieu || 0),
        so_luot_tai: Number(stats.so_luot_tai || 0),
        so_luot_xem: Number(stats.so_luot_xem || 0)
      }
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/profile/me
router.put('/me', async (req, res, next) => {
  try {
    const {
      ho_ten,
      ma_khoa,
      nam_hoc,
      mac_dinh_an_danh
    } = req.body;

    const pool = await poolPromise;

    if (ma_khoa !== undefined && ma_khoa !== null) {
      const khoaResult = await pool.request()
        .input('ma_khoa', sql.Int, Number(ma_khoa))
        .input('ma_truong', sql.Int, req.currentUser.ma_truong)
        .query(`
          SELECT ma_khoa
          FROM KHOA
          WHERE ma_khoa = @ma_khoa
            AND ma_truong = @ma_truong
        `);

      if (!khoaResult.recordset[0]) {
        return res.status(400).json({
          message: 'Khoa không thuộc trường của người dùng'
        });
      }
    }

    const result = await pool.request()
      .input('uid', sql.VarChar(128), req.firebaseToken.uid)
      .input(
        'ho_ten',
        sql.NVarChar(255),
        ho_ten === undefined ? req.currentUser.ho_ten : ho_ten
      )
      .input(
        'ma_khoa',
        sql.Int,
        ma_khoa === undefined ? req.currentUser.ma_khoa : ma_khoa
      )
      .input(
        'nam_hoc',
        sql.VarChar(20),
        nam_hoc === undefined ? req.currentUser.nam_hoc : nam_hoc
      )
      .input(
        'mac_dinh_an_danh',
        sql.Bit,
        mac_dinh_an_danh === undefined
          ? req.currentUser.mac_dinh_an_danh
          : Boolean(mac_dinh_an_danh)
      )
      .query(`
        UPDATE NGUOI_DUNG
        SET
          ho_ten = @ho_ten,
          ma_khoa = @ma_khoa,
          nam_hoc = @nam_hoc,
          mac_dinh_an_danh = @mac_dinh_an_danh,
          ngay_cap_nhat = SYSUTCDATETIME()
        OUTPUT INSERTED.*
        WHERE uid_firebase = @uid
      `);

    res.json({
      message: 'Đã cập nhật hồ sơ',
      user: result.recordset[0]
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/profile/avatar
router.post('/avatar', (req, res, next) => {
  upload.single('avatar')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ message: 'Ảnh vượt quá 5MB' });
    }
    if (err) {
      return res.status(400).json({ message: err.message });
    }
    next();
  });
}, async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Vui lòng chọn ảnh đại diện' });
    }
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    const pool = await poolPromise;
    const result = await pool.request()
      .input('uid', sql.VarChar(128), req.firebaseToken.uid)
      .input('avatarUrl', sql.NVarChar(1000), avatarUrl)
      .query(`
        UPDATE NGUOI_DUNG
        SET link_anh_dai_dien = @avatarUrl, ngay_cap_nhat = SYSUTCDATETIME()
        OUTPUT INSERTED.*
        WHERE uid_firebase = @uid
      `);

    res.json({
      message: 'Đã cập nhật ảnh đại diện',
      user: result.recordset[0]
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/profile/password
router.patch('/password', async (req, res) => {
  const { new_password } = req.body;

  if (!new_password || new_password.length < 6) {
    return res.status(400).json({
      message: 'Mật khẩu mới phải có ít nhất 6 ký tự'
    });
  }

  try {
    await firebaseAuth.updateUser(req.firebaseToken.uid, {
      password: new_password
    });

    res.json({
      message: 'Đổi mật khẩu thành công'
    });
  } catch (err) {
    res.status(400).json({
      message: 'Không đổi được mật khẩu',
      detail: err.message
    });
  }
});

module.exports = router;
