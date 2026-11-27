const express = require('express');
const rateLimit = require('express-rate-limit');

const { auth: firebaseAuth } = require('../config/firebaseAdmin');
const { sql, poolPromise } = require('../config/db');
const { requireFirebaseAuth } = require('../middlewares/auth');
const {
  normalizeEmail,
  isValidEmail,
  matchesEduDomain
} = require('../utils/email');

const router = express.Router();

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: {
    message: 'Quá nhiều yêu cầu đăng ký, vui lòng thử lại sau'
  }
});

// Public: lấy danh sách trường cho màn Register
router.get('/schools', async (req, res, next) => {
  try {
    const pool = await poolPromise;

    const result = await pool.request().query(`
      SELECT 
        th.ma_truong,
        th.ten_truong,
        th.ma_code,
        th.mien_email_edu,
        th.ngay_tao,
        COUNT(k.ma_khoa) AS so_khoa
      FROM TRUONG_HOC th
      LEFT JOIN KHOA k ON th.ma_truong = k.ma_truong
      GROUP BY 
        th.ma_truong,
        th.ten_truong,
        th.ma_code,
        th.mien_email_edu,
        th.ngay_tao
      ORDER BY th.ten_truong ASC
    `);

    res.json({
      items: result.recordset
    });
  } catch (err) {
    next(err);
  }
});

// Public: lấy khoa theo trường
router.get('/schools/:ma_truong/departments', async (req, res, next) => {
  try {
    const maTruong = Number(req.params.ma_truong);

    if (!maTruong) {
      return res.status(400).json({
        message: 'ma_truong không hợp lệ'
      });
    }

    const pool = await poolPromise;

    const result = await pool.request()
      .input('ma_truong', sql.Int, maTruong)
      .query(`
        SELECT ma_khoa, ma_truong, ten_khoa, ngay_tao
        FROM KHOA
        WHERE ma_truong = @ma_truong
        ORDER BY ten_khoa ASC
      `);

    res.json({
      items: result.recordset
    });
  } catch (err) {
    next(err);
  }
});

// API Đăng ký: kiểm tra miền EDU + tạo user Firebase bằng Admin SDK
router.post('/register', registerLimiter, async (req, res, next) => {
  let createdFirebaseUser = null;

  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');
    const maTruong = Number(req.body.ma_truong);
    const maKhoa = req.body.ma_khoa ? Number(req.body.ma_khoa) : null;
    const hoTen = req.body.ho_ten ? String(req.body.ho_ten).trim() : null;
    const namHoc = req.body.nam_hoc ? String(req.body.nam_hoc).trim() : null;

    if (!isValidEmail(email)) {
      return res.status(400).json({
        message: 'Email không đúng định dạng'
      });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({
        message: 'Mật khẩu phải có ít nhất 6 ký tự'
      });
    }

    if (!maTruong) {
      return res.status(400).json({
        message: 'Vui lòng chọn trường'
      });
    }

    const pool = await poolPromise;

    // 1. Lấy trường
    const schoolResult = await pool.request()
      .input('ma_truong', sql.Int, maTruong)
      .query(`
        SELECT ma_truong, ten_truong, mien_email_edu
        FROM TRUONG_HOC
        WHERE ma_truong = @ma_truong
      `);

    const school = schoolResult.recordset[0];

    if (!school) {
      return res.status(404).json({
        message: 'Trường học không tồn tại'
      });
    }

    // 2. Kiểm tra email có thuộc miền EDU của trường không
    if (!matchesEduDomain(email, school.mien_email_edu)) {
      return res.status(400).json({
        message: `Email phải thuộc miền ${school.mien_email_edu}`
      });
    }

    // 3. Nếu có chọn khoa thì kiểm tra khoa thuộc đúng trường
    if (maKhoa) {
      const khoaResult = await pool.request()
        .input('ma_khoa', sql.Int, maKhoa)
        .input('ma_truong', sql.Int, maTruong)
        .query(`
          SELECT ma_khoa
          FROM KHOA
          WHERE ma_khoa = @ma_khoa
            AND ma_truong = @ma_truong
        `);

      if (!khoaResult.recordset[0]) {
        return res.status(400).json({
          message: 'Khoa không thuộc trường đã chọn'
        });
      }
    }

    // 4. Kiểm tra email đã có trong DB chưa
    const existedDb = await pool.request()
      .input('email', sql.VarChar(320), email)
      .query(`
        SELECT ma_nguoi_dung
        FROM NGUOI_DUNG
        WHERE email = @email
      `);

    if (existedDb.recordset[0]) {
      return res.status(409).json({
        message: 'Email đã tồn tại trong hệ thống'
      });
    }

    // 5. Kiểm tra email đã có trên Firebase chưa
    try {
      await firebaseAuth.getUserByEmail(email);

      return res.status(409).json({
        message: 'Email đã tồn tại trên Firebase Authentication'
      });
    } catch (err) {
      if (err.code !== 'auth/user-not-found') {
        throw err;
      }
    }

    // 6. Tạo Firebase user bằng Admin SDK
    createdFirebaseUser = await firebaseAuth.createUser({
      email,
      password,
      displayName: hoTen || undefined,
      emailVerified: false,
      disabled: false
    });

    // 7. Tạo NGUOI_DUNG trạng thái unverified
    const insertResult = await pool.request()
      .input('uid_firebase', sql.VarChar(128), createdFirebaseUser.uid)
      .input('email', sql.VarChar(320), email)
      .input('ho_ten', sql.NVarChar(255), hoTen)
      .input('ma_truong', sql.Int, maTruong)
      .input('ma_khoa', sql.Int, maKhoa)
      .input('nam_hoc', sql.VarChar(20), namHoc)
      .query(`
        INSERT INTO NGUOI_DUNG (
          uid_firebase,
          email,
          ho_ten,
          vai_tro,
          trang_thai_tai_khoan,
          trang_thai_xac_thuc,
          ma_truong,
          ma_khoa,
          nam_hoc,
          mac_dinh_an_danh,
          ngay_tao,
          ngay_cap_nhat
        )
        OUTPUT INSERTED.*
        VALUES (
          @uid_firebase,
          @email,
          @ho_ten,
          'student',
          'active',
          'unverified',
          @ma_truong,
          @ma_khoa,
          @nam_hoc,
          0,
          SYSUTCDATETIME(),
          SYSUTCDATETIME()
        )
      `);

    return res.status(201).json({
      message: 'Đăng ký thành công. Vui lòng xác thực email EDU.',
      firebase_uid: createdFirebaseUser.uid,
      user: insertResult.recordset[0]
    });
  } catch (err) {
    // Nếu DB insert lỗi sau khi Firebase đã tạo user thì rollback Firebase user
    if (createdFirebaseUser) {
      await firebaseAuth.deleteUser(createdFirebaseUser.uid).catch(() => {});
    }

    if (err.code === 'auth/email-already-exists') {
      return res.status(409).json({
        message: 'Email đã tồn tại trên Firebase'
      });
    }

    if (err.code === 'auth/invalid-password') {
      return res.status(400).json({
        message: 'Mật khẩu không hợp lệ'
      });
    }

    if ([2601, 2627].includes(err.number)) {
      return res.status(409).json({
        message: 'Dữ liệu đã tồn tại'
      });
    }

    next(err);
  }
});

// Kiểm tra email có thuộc miền EDU của trường trước khi đăng ký (SD01 / UC11.2)
router.post('/validate-email', async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const maTruong = Number(req.body?.ma_truong);

    if (!isValidEmail(email)) {
      return res.status(400).json({
        valid: false,
        code: 'INVALID_EMAIL',
        message: 'Email không đúng định dạng'
      });
    }

    if (!Number.isInteger(maTruong) || maTruong <= 0) {
      return res.status(400).json({
        valid: false,
        code: 'INVALID_SCHOOL',
        message: 'Vui lòng chọn trường học hợp lệ'
      });
    }

    const pool = await poolPromise;
    const schoolResult = await pool.request()
      .input('ma_truong', sql.Int, maTruong)
      .query(`
        SELECT ma_truong, ten_truong, mien_email_edu
        FROM TRUONG_HOC
        WHERE ma_truong = @ma_truong
      `);

    const school = schoolResult.recordset[0];
    if (!school) {
      return res.status(404).json({
        valid: false,
        code: 'SCHOOL_NOT_FOUND',
        message: 'Trường học không tồn tại'
      });
    }

    if (!matchesEduDomain(email, school.mien_email_edu)) {
      return res.status(400).json({
        valid: false,
        code: 'EMAIL_NOT_EDU',
        message: `Email phải thuộc miền ${school.mien_email_edu}`
      });
    }

    return res.json({
      valid: true,
      message: 'Email EDU hợp lệ',
      mien_email_edu: school.mien_email_edu
    });
  } catch (err) {
    next(err);
  }
});

// Sau khi user bấm link xác thực email, Flutter gọi API này để sync DB (UC11.2)
// Hỗ trợ cả /sync-email-verification và alias /sync-verification
router.post(['/sync-email-verification', '/sync-verification'], requireFirebaseAuth, async (req, res, next) => {
  try {
    const uid = req.firebaseToken.uid;

    const firebaseUser = await firebaseAuth.getUser(uid);

    if (!firebaseUser.emailVerified) {
      return res.status(202).json({
        verified: false,
        message: 'Email Firebase vẫn chưa được xác thực'
      });
    }

    const pool = await poolPromise;

    const result = await pool.request()
      .input('uid', sql.VarChar(128), uid)
      .query(`
        UPDATE NGUOI_DUNG
        SET
          trang_thai_xac_thuc = 'verified',
          ngay_xac_thuc_email = COALESCE(ngay_xac_thuc_email, SYSUTCDATETIME()),
          ngay_cap_nhat = SYSUTCDATETIME()
        OUTPUT INSERTED.*
        WHERE uid_firebase = @uid
      `);

    const user = result.recordset[0];

    if (!user) {
      return res.status(404).json({
        message: 'Không tìm thấy người dùng trong DB'
      });
    }

    res.json({
      verified: true,
      message: 'Đã đồng bộ trạng thái xác thực email',
      user
    });
  } catch (err) {
    next(err);
  }
});

// Lấy thông tin user hiện tại
router.get('/me', requireFirebaseAuth, async (req, res, next) => {
  try {
    const uid = req.firebaseToken.uid;

    const firebaseUser = await firebaseAuth.getUser(uid);

    const pool = await poolPromise;

    // Nếu Firebase đã verified thì tự đồng bộ DB
    if (firebaseUser.emailVerified) {
      await pool.request()
        .input('uid', sql.VarChar(128), uid)
        .query(`
          UPDATE NGUOI_DUNG
          SET
            trang_thai_xac_thuc = 'verified',
            ngay_xac_thuc_email = COALESCE(ngay_xac_thuc_email, SYSUTCDATETIME()),
            ngay_cap_nhat = SYSUTCDATETIME()
          WHERE uid_firebase = @uid
        `);
    }

    const result = await pool.request()
      .input('uid', sql.VarChar(128), uid)
      .query(`
        SELECT
          nd.*,
          th.ten_truong,
          k.ten_khoa
        FROM NGUOI_DUNG nd
        LEFT JOIN TRUONG_HOC th ON nd.ma_truong = th.ma_truong
        LEFT JOIN KHOA k ON nd.ma_khoa = k.ma_khoa
        WHERE nd.uid_firebase = @uid
      `);

    const user = result.recordset[0];

    if (!user) {
      return res.status(404).json({
        message: 'Không tìm thấy người dùng'
      });
    }

    if (user.trang_thai_tai_khoan === 'locked') {
      return res.status(423).json({
        message: 'Tài khoản đã bị khóa'
      });
    }

    res.json({
      user,
      firebase: {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        emailVerified: firebaseUser.emailVerified,
        disabled: firebaseUser.disabled
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;