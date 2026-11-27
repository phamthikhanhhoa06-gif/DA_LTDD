const express = require('express');

const { auth: firebaseAuth } = require('../config/firebaseAdmin');
const { sql, poolPromise } = require('../config/db');
const {
  requireFirebaseAuth,
  loadDbUser,
  requireAdmin
} = require('../middlewares/auth');
const { recordAuditLog } = require('../utils/auditLogger');

const router = express.Router();

router.use(requireFirebaseAuth, loadDbUser, requireAdmin);

// GET /api/admin/users?q=&page=&limit=
router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page || 1), 1);
    const limit = Math.min(Math.max(Number(req.query.limit || 20), 1), 100);
    const offset = (page - 1) * limit;

    const q = String(req.query.q || '').trim();
    const role = String(req.query.role || '').trim();
    const status = String(req.query.status || '').trim();

    const pool = await poolPromise;

    const result = await pool.request()
      .input('q', sql.NVarChar(255), q)
      .input('like', sql.NVarChar(255), `%${q}%`)
      .input('role', sql.VarChar(20), role)
      .input('status', sql.VarChar(20), status)
      .input('offset', sql.Int, offset)
      .input('limit', sql.Int, limit)
      .query(`
        SELECT
          nd.ma_nguoi_dung,
          nd.uid_firebase,
          nd.email,
          nd.ho_ten,
          nd.vai_tro,
          nd.trang_thai_tai_khoan,
          nd.trang_thai_xac_thuc,
          nd.ma_truong,
          nd.ma_khoa,
          nd.nam_hoc,
          nd.ngay_tao,
          th.ten_truong,
          k.ten_khoa,
          COUNT(*) OVER() AS total
        FROM NGUOI_DUNG nd
        LEFT JOIN TRUONG_HOC th ON nd.ma_truong = th.ma_truong
        LEFT JOIN KHOA k ON nd.ma_khoa = k.ma_khoa
        WHERE
          (@q = '' OR nd.email LIKE @like OR nd.ho_ten LIKE @like)
          AND (@role = '' OR nd.vai_tro = @role)
          AND (@status = '' OR nd.trang_thai_tai_khoan = @status)
        ORDER BY nd.ngay_tao DESC
        OFFSET @offset ROWS
        FETCH NEXT @limit ROWS ONLY
      `);

    const total = result.recordset[0]?.total || 0;
    const items = result.recordset.map(({ total, ...row }) => row);

    res.json({
      items,
      total,
      page,
      limit
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:id/status
router.patch('/:id/status', async (req, res, next) => {
  try {
    const maNguoiDung = Number(req.params.id);
    const status = String(req.body.trang_thai_tai_khoan || '').trim();

    if (!Number.isInteger(maNguoiDung) || maNguoiDung <= 0) {
      return res.status(400).json({ message: 'ID người dùng không hợp lệ' });
    }

    if (!['active', 'locked'].includes(status)) {
      return res.status(400).json({
        message: 'trang_thai_tai_khoan phải là active hoặc locked'
      });
    }

    const pool = await poolPromise;

    const findResult = await pool.request()
      .input('id', sql.Int, maNguoiDung)
      .query(`
        SELECT ma_nguoi_dung, uid_firebase, email, ho_ten, vai_tro
        FROM NGUOI_DUNG
        WHERE ma_nguoi_dung = @id
      `);

    const target = findResult.recordset[0];

    if (!target) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }

    if (target.ma_nguoi_dung === req.currentUser.ma_nguoi_dung && status === 'locked') {
      return res.status(400).json({ message: 'Admin không thể tự khóa chính mình' });
    }

    if (target.vai_tro === 'admin' && status === 'locked') {
      return res.status(400).json({ message: 'Không thể khóa tài khoản Admin' });
    }

    // Đồng bộ sang Firebase
    try {
      await firebaseAuth.updateUser(target.uid_firebase, {
        disabled: status === 'locked'
      });
    } catch (fbErr) {
      console.error('[ADMIN USERS] Firebase updateUser lỗi:', fbErr.code, fbErr.message);
      return res.status(400).json({
        message: 'Không cập nhật được trạng thái trên Firebase',
        detail: fbErr.message
      });
    }

    const updateResult = await pool.request()
      .input('id', sql.Int, maNguoiDung)
      .input('status', sql.VarChar(20), status)
      .query(`
        UPDATE NGUOI_DUNG
        SET trang_thai_tai_khoan = @status,
            ngay_cap_nhat = SYSUTCDATETIME()
        OUTPUT INSERTED.*
        WHERE ma_nguoi_dung = @id
      `);

    const updatedUser = updateResult.recordset[0];
    const reason = req.body?.ly_do ? String(req.body.ly_do).trim() : '';

    // Ghi nhật ký kiểm toán (UC11.3 / UC-D20)
    await recordAuditLog({
      ma_nguoi_thuc_hien: req.currentUser.ma_nguoi_dung,
      hanh_dong: status === 'locked' ? 'LOCK_USER' : 'UNLOCK_USER',
      loai_thuc_the: 'nguoi_dung',
      ma_thuc_the: maNguoiDung,
      chi_tiet: `${status === 'locked' ? 'Khóa' : 'Mở khóa'} tài khoản ${target.email || `#${maNguoiDung}`}${reason ? `. Lý do: ${reason}` : ''}`,
      ip_address: req.ip || req.socket?.remoteAddress
    });

    res.json({
      message: status === 'locked' ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản',
      user: updatedUser
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:id/role
// Chỉ dùng cho cấp/thu hồi moderator
router.patch('/:id/role', async (req, res, next) => {
  try {
    const maNguoiDung = Number(req.params.id);
    const vaiTro = String(req.body.vai_tro || '').trim();

    if (!['student', 'moderator'].includes(vaiTro)) {
      return res.status(400).json({
        message: 'Chức năng này chỉ cho phép student hoặc moderator'
      });
    }

    const pool = await poolPromise;

    const findResult = await pool.request()
      .input('id', sql.Int, maNguoiDung)
      .query(`
        SELECT ma_nguoi_dung, email, ho_ten, vai_tro
        FROM NGUOI_DUNG
        WHERE ma_nguoi_dung = @id
      `);

    const target = findResult.recordset[0];

    if (!target) {
      return res.status(404).json({
        message: 'Không tìm thấy người dùng'
      });
    }

    if (target.vai_tro === 'admin') {
      return res.status(400).json({
        message: 'Không đổi quyền Admin bằng chức năng này'
      });
    }

    const updateResult = await pool.request()
      .input('id', sql.Int, maNguoiDung)
      .input('vai_tro', sql.VarChar(20), vaiTro)
      .query(`
        UPDATE NGUOI_DUNG
        SET
          vai_tro = @vai_tro,
          ngay_cap_nhat = SYSUTCDATETIME()
        OUTPUT INSERTED.*
        WHERE ma_nguoi_dung = @id
      `);

    const updatedUser = updateResult.recordset[0];

    // Ghi nhật ký kiểm toán (UC11.3 / UC-D20)
    await recordAuditLog({
      ma_nguoi_thuc_hien: req.currentUser.ma_nguoi_dung,
      hanh_dong: vaiTro === 'moderator' ? 'GRANT_MODERATOR' : 'REVOKE_MODERATOR',
      loai_thuc_the: 'nguoi_dung',
      ma_thuc_the: maNguoiDung,
      chi_tiet: `${vaiTro === 'moderator' ? 'Cấp quyền Moderator cho' : 'Thu hồi quyền Moderator của'} ${target.email || `#${maNguoiDung}`}`,
      ip_address: req.ip || req.socket?.remoteAddress
    });

    res.json({
      message: vaiTro === 'moderator'
        ? 'Đã cấp quyền Moderator'
        : 'Đã thu hồi quyền Moderator',
      user: updatedUser
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;