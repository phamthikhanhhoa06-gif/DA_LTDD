const { auth: firebaseAuth } = require('../config/firebaseAdmin');
const { sql, poolPromise } = require('../config/db');

async function requireFirebaseAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';

    if (!authHeader.startsWith('Bearer ')) {
      console.warn('[AUTH] Thiếu header Authorization Bearer');
      return res.status(401).json({
        message: 'Thiếu Authorization Bearer token'
      });
    }

    const idToken = authHeader.substring('Bearer '.length).trim();

    if (!idToken || idToken === 'undefined' || idToken === 'null') {
      console.warn('[AUTH] Token rỗng hoặc là chuỗi "undefined"/"null"');
      return res.status(401).json({
        message: 'Firebase ID Token rỗng hoặc không hợp lệ'
      });
    }

    // Bỏ checkRevoked (tham số true) trước để loại trừ lỗi do gọi mạng phụ.
    // Nếu ổn, có thể bật lại sau bằng cách đổi thành:
    // admin.auth().verifyIdToken(idToken, true)
    const decodedToken = await firebaseAuth.verifyIdToken(idToken);

    console.log('[AUTH] OK - uid:', decodedToken.uid, '| email:', decodedToken.email, '| aud:', decodedToken.aud);

    req.firebaseToken = decodedToken;
    next();
  } catch (err) {
    console.error('[AUTH] verifyIdToken THẤT BẠI');
    console.error('  code   :', err.code);
    console.error('  message:', err.message);

    return res.status(401).json({
      message: 'Firebase ID Token không hợp lệ hoặc hết hạn',
      code: err.code,
      detail: err.message
    });
  }
}

async function loadDbUser(req, res, next) {
  try {
    const pool = await poolPromise;

    const result = await pool.request()
      .input('uid', sql.VarChar(128), req.firebaseToken.uid)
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
      console.warn('[AUTH] Không tìm thấy NGUOI_DUNG với uid_firebase =', req.firebaseToken.uid);
      return res.status(404).json({
        message: 'Không tìm thấy người dùng trong hệ thống'
      });
    }

    req.currentUser = user;
    next();
  } catch (err) {
    next(err);
  }
}

function requireActiveUser(req, res, next) {
  if (req.currentUser.trang_thai_tai_khoan !== 'active') {
    return res.status(423).json({ message: 'Tài khoản đã bị khóa' });
  }
  next();
}

function requireVerifiedUser(req, res, next) {
  if (req.currentUser.trang_thai_xac_thuc !== 'verified') {
    return res.status(403).json({ message: 'Tài khoản chưa xác thực email EDU' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (req.currentUser.trang_thai_tai_khoan !== 'active') {
    return res.status(423).json({ message: 'Tài khoản Admin đã bị khóa' });
  }

  if (req.currentUser.vai_tro !== 'admin') {
    return res.status(403).json({ message: 'Chỉ Admin mới có quyền truy cập' });
  }

  next();
}

// Dùng cho các thao tác kiểm duyệt. Middleware này phải được đặt sau
// requireFirebaseAuth và loadDbUser để req.currentUser luôn là dữ liệu DB mới nhất.
function requireModeratorOrAdmin(req, res, next) {
  if (!req.currentUser) {
    return res.status(401).json({ message: 'Chưa xác thực người dùng' });
  }

  if (req.currentUser.trang_thai_tai_khoan !== 'active') {
    return res.status(423).json({ message: 'Tài khoản đã bị khóa' });
  }

  if (!['admin', 'moderator'].includes(req.currentUser.vai_tro)) {
    return res.status(403).json({
      message: 'Bạn không có quyền kiểm duyệt'
    });
  }

  next();
}

module.exports = {
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireVerifiedUser,
  requireAdmin,
  requireModeratorOrAdmin
};
