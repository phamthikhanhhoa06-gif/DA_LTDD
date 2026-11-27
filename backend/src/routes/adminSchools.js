const express = require('express');

const { sql, poolPromise } = require('../config/db');
const {
  requireFirebaseAuth,
  loadDbUser,
  requireAdmin,
} = require('../middlewares/auth');

const { normalizeDomain } = require('../utils/email');
const { recordAuditLog } = require('../utils/auditLogger');

const router = express.Router();

router.use(requireFirebaseAuth, loadDbUser, requireAdmin);

function isValidDomain(domain) {
  return /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain);
}

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

function handleSqlUniqueError(err, res, next) {
  if ([2601, 2627].includes(err.number)) {
    return res.status(409).json({
      message: 'Tên trường, mã trường hoặc miền email EDU đã tồn tại',
    });
  }

  next(err);
}

// GET /api/admin/schools
router.get('/', async (req, res, next) => {
  try {
    const pool = await poolPromise;

    const result = await pool.request().query(`
      SELECT
        th.ma_truong,
        th.ten_truong,
        th.ma_code,
        th.mien_email_edu,
        th.ngay_tao,
        COUNT(DISTINCT k.ma_khoa) AS so_khoa,
        COUNT(DISTINCT nd.ma_nguoi_dung) AS so_nguoi_dung
      FROM TRUONG_HOC th
      LEFT JOIN KHOA k
        ON th.ma_truong = k.ma_truong
      LEFT JOIN NGUOI_DUNG nd
        ON th.ma_truong = nd.ma_truong
      GROUP BY
        th.ma_truong,
        th.ten_truong,
        th.ma_code,
        th.mien_email_edu,
        th.ngay_tao
      ORDER BY th.ngay_tao DESC
    `);

    return res.json({
      items: result.recordset,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/schools
router.post('/', async (req, res, next) => {
  try {
    const tenTruong = String(req.body.ten_truong || '').trim();
    const maCode = String(req.body.ma_code || '').trim().toUpperCase();
    const domain = normalizeDomain(req.body.mien_email_edu);

    if (!tenTruong || !maCode || !domain) {
      return res.status(400).json({
        message: 'Vui lòng nhập đủ tên trường, mã trường, miền email EDU',
      });
    }

    if (!isValidDomain(domain)) {
      return res.status(400).json({
        message: 'Miền email EDU không hợp lệ',
      });
    }

    const pool = await poolPromise;

    const result = await pool
      .request()
      .input('ten_truong', sql.NVarChar(255), tenTruong)
      .input('ma_code', sql.VarChar(50), maCode)
      .input('mien_email_edu', sql.VarChar(255), domain)
      .query(`
        INSERT INTO TRUONG_HOC (
          ten_truong,
          ma_code,
          mien_email_edu,
          ngay_tao
        )
        OUTPUT INSERTED.*
        VALUES (
          @ten_truong,
          @ma_code,
          @mien_email_edu,
          SYSUTCDATETIME()
        )
      `);

    const createdSchool = result.recordset[0];

    await recordAuditLog({
      ma_nguoi_thuc_hien: req.currentUser.ma_nguoi_dung,
      hanh_dong: 'CREATE_SCHOOL',
      loai_thuc_the: 'truong_hoc',
      ma_thuc_the: createdSchool?.ma_truong || null,
      chi_tiet: `Thêm trường "${tenTruong}" (${maCode}) với miền @${domain}`,
      ip_address: req.ip || req.socket?.remoteAddress
    });

    return res.status(201).json({
      message: 'Đã thêm trường học',
      school: createdSchool,
    });
  } catch (err) {
    handleSqlUniqueError(err, res, next);
  }
});

// PUT /api/admin/schools/:ma_truong
router.put('/:ma_truong', async (req, res, next) => {
  try {
    const maTruong = Number(req.params.ma_truong);
    const tenTruong = String(req.body.ten_truong || '').trim();
    const maCode = String(req.body.ma_code || '').trim().toUpperCase();
    const domain = normalizeDomain(req.body.mien_email_edu);

    if (!isPositiveInteger(maTruong)) {
      return res.status(400).json({
        message: 'ma_truong không hợp lệ',
      });
    }

    if (!tenTruong || !maCode || !domain) {
      return res.status(400).json({
        message: 'Vui lòng nhập đủ tên trường, mã trường, miền email EDU',
      });
    }

    if (!isValidDomain(domain)) {
      return res.status(400).json({
        message: 'Miền email EDU không hợp lệ',
      });
    }

    const pool = await poolPromise;

    const result = await pool
      .request()
      .input('ma_truong', sql.Int, maTruong)
      .input('ten_truong', sql.NVarChar(255), tenTruong)
      .input('ma_code', sql.VarChar(50), maCode)
      .input('mien_email_edu', sql.VarChar(255), domain)
      .query(`
        UPDATE TRUONG_HOC
        SET
          ten_truong = @ten_truong,
          ma_code = @ma_code,
          mien_email_edu = @mien_email_edu
        OUTPUT INSERTED.*
        WHERE ma_truong = @ma_truong
      `);

    const school = result.recordset[0];

    if (!school) {
      return res.status(404).json({
        message: 'Không tìm thấy trường học',
      });
    }

    await recordAuditLog({
      ma_nguoi_thuc_hien: req.currentUser.ma_nguoi_dung,
      hanh_dong: 'UPDATE_SCHOOL',
      loai_thuc_the: 'truong_hoc',
      ma_thuc_the: maTruong,
      chi_tiet: `Cập nhật trường "${tenTruong}" (${maCode}) — miền @${domain}`,
      ip_address: req.ip || req.socket?.remoteAddress
    });

    return res.json({
      message: 'Đã cập nhật trường học',
      school,
    });
  } catch (err) {
    handleSqlUniqueError(err, res, next);
  }
});

// ==========================================
// CÁC ROUTE XỬ LÝ KHOA (DEPARTMENTS / KHOAS)
// ==========================================

// 1. LẤY DANH SÁCH KHOA (Chấp nhận cả /departments lẫn /khoas)
router.get(['/:ma_truong/departments', '/:ma_truong/khoas'], async (req, res, next) => {
  try {
    const maTruong = Number(req.params.ma_truong);

    if (!Number.isInteger(maTruong) || maTruong <= 0) {
      return res.status(400).json({ message: 'ma_truong không hợp lệ' });
    }

    const pool = await poolPromise;
    const result = await pool
      .request()
      .input('ma_truong', sql.Int, maTruong)
      .query(`
        SELECT ma_khoa, ma_truong, ten_khoa, ngay_tao
        FROM KHOA
        WHERE ma_truong = @ma_truong
        ORDER BY ten_khoa ASC
      `);

    res.json({
      items: result.recordset,
    });
  } catch (err) {
    next(err);
  }
});

// 2. THÊM KHOA (Chấp nhận cả /departments lẫn /khoas)
router.post(['/:ma_truong/departments', '/:ma_truong/khoas'], async (req, res, next) => {
  try {
    const maTruong = Number(req.params.ma_truong);
    const tenKhoa = String(req.body.ten_khoa || '').trim();

    if (!Number.isInteger(maTruong) || !tenKhoa) {
      return res.status(400).json({ message: 'Thiếu ma_truong hoặc ten_khoa' });
    }

    const pool = await poolPromise;
    const result = await pool
      .request()
      .input('ma_truong', sql.Int, maTruong)
      .input('ten_khoa', sql.NVarChar(255), tenKhoa)
      .query(`
        INSERT INTO KHOA (ma_truong, ten_khoa, ngay_tao)
        OUTPUT INSERTED.*
        VALUES (@ma_truong, @ten_khoa, SYSUTCDATETIME())
      `);

    const createdDept = result.recordset[0];

    await recordAuditLog({
      ma_nguoi_thuc_hien: req.currentUser.ma_nguoi_dung,
      hanh_dong: 'CREATE_DEPARTMENT',
      loai_thuc_the: 'khoa',
      ma_thuc_the: createdDept?.ma_khoa || null,
      chi_tiet: `Thêm khoa "${tenKhoa}" cho trường #${maTruong}`,
      ip_address: req.ip || req.socket?.remoteAddress
    });

    res.status(201).json({
      message: 'Đã thêm khoa',
      department: createdDept,
    });
  } catch (err) {
    if (err.number === 547) {
      return res.status(404).json({ message: 'Trường học không tồn tại' });
    }
    if ([2601, 2627].includes(err.number)) {
      return res.status(409).json({ message: 'Khoa đã tồn tại trong trường này' });
    }
    next(err);
  }
});

// 3. CẬP NHẬT KHOA (Chấp nhận cả /departments/:ma_khoa lẫn /khoas/:ma_khoa)
router.put(['/departments/:ma_khoa', '/khoas/:ma_khoa'], async (req, res, next) => {
  try {
    const maKhoa = Number(req.params.ma_khoa);
    const tenKhoa = String(req.body.ten_khoa || '').trim();

    if (!Number.isInteger(maKhoa) || !tenKhoa) {
      return res.status(400).json({ message: 'Thiếu ma_khoa hoặc ten_khoa' });
    }

    const pool = await poolPromise;
    const result = await pool
      .request()
      .input('ma_khoa', sql.Int, maKhoa)
      .input('ten_khoa', sql.NVarChar(255), tenKhoa)
      .query(`
        UPDATE KHOA
        SET ten_khoa = @ten_khoa
        OUTPUT INSERTED.*
        WHERE ma_khoa = @ma_khoa
      `);

    if (!result.recordset[0]) {
      return res.status(404).json({ message: 'Không tìm thấy khoa' });
    }

    const updatedDept = result.recordset[0];

    await recordAuditLog({
      ma_nguoi_thuc_hien: req.currentUser.ma_nguoi_dung,
      hanh_dong: 'UPDATE_DEPARTMENT',
      loai_thuc_the: 'khoa',
      ma_thuc_the: maKhoa,
      chi_tiet: `Cập nhật tên khoa #${maKhoa} thành "${tenKhoa}"`,
      ip_address: req.ip || req.socket?.remoteAddress
    });

    res.json({
      message: 'Đã cập nhật khoa',
      department: updatedDept,
    });
  } catch (err) {
    if ([2601, 2627].includes(err.number)) {
      return res.status(409).json({ message: 'Tên khoa đã tồn tại' });
    }
    next(err);
  }
});

// 4. XÓA KHOA (Chấp nhận cả /departments/:ma_khoa lẫn /khoas/:ma_khoa)
router.delete(['/departments/:ma_khoa', '/khoas/:ma_khoa'], async (req, res, next) => {
  try {
    const maKhoa = Number(req.params.ma_khoa);

    if (!Number.isInteger(maKhoa)) {
      return res.status(400).json({ message: 'ma_khoa không hợp lệ' });
    }

    const pool = await poolPromise;
    const checkResult = await pool
      .request()
      .input('ma_khoa', sql.Int, maKhoa)
      .query(`SELECT COUNT(*) AS total FROM NGUOI_DUNG WHERE ma_khoa = @ma_khoa`);

    if (checkResult.recordset[0].total > 0) {
      return res.status(400).json({
        message: 'Không thể xóa khoa vì đã có người dùng thuộc khoa này',
      });
    }

    const deleteResult = await pool
      .request()
      .input('ma_khoa', sql.Int, maKhoa)
      .query(`DELETE FROM KHOA OUTPUT DELETED.ten_khoa WHERE ma_khoa = @ma_khoa`);

    if (!deleteResult.recordset[0]) {
      return res.status(404).json({ message: 'Không tìm thấy khoa' });
    }

    await recordAuditLog({
      ma_nguoi_thuc_hien: req.currentUser.ma_nguoi_dung,
      hanh_dong: 'DELETE_DEPARTMENT',
      loai_thuc_the: 'khoa',
      ma_thuc_the: maKhoa,
      chi_tiet: `Xóa khoa "${deleteResult.recordset[0].ten_khoa}" (#${maKhoa})`,
      ip_address: req.ip || req.socket?.remoteAddress
    });

    res.json({ message: 'Đã xóa khoa' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;