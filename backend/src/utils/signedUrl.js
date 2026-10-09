const crypto = require('crypto');

const SIGNED_SECRET = process.env.SIGNED_URL_SECRET || 'studentdocs_signed_secret_key_2026';
const EXPIRES_IN_SECONDS = 5 * 60; // 5 phút (300 giây)

/**
 * Sinh Signed Token tải file có thời hạn 5 phút
 * @param {number} maTaiLieu ID tài liệu
 * @param {number} maNguoiDung ID người dùng yêu cầu tải
 * @returns {{ token: string, expiresAt: number }}
 */
function generateDownloadSignedToken(maTaiLieu, maNguoiDung) {
  const expiresAt = Math.floor(Date.now() / 1000) + EXPIRES_IN_SECONDS;
  const payload = `${maTaiLieu}:${maNguoiDung}:${expiresAt}`;
  const signature = crypto
    .createHmac('sha256', SIGNED_SECRET)
    .update(payload)
    .digest('hex');

  const token = Buffer.from(`${payload}:${signature}`).toString('base64url');

  return {
    token,
    expiresAt,
    expiresInSeconds: EXPIRES_IN_SECONDS
  };
}

/**
 * Kiểm tra và giải mã Signed Token tải file
 * Trả về { valid: true, maTaiLieu, maNguoiDung } hoặc { valid: false, error: string }
 * @param {string} token Chuỗi token nhận được từ URL
 * @param {number} [expectedDocId] ID tài liệu mong đợi (tùy chọn)
 */
function verifyDownloadSignedToken(token, expectedDocId = null) {
  try {
    if (!token) {
      return { valid: false, error: 'Thiếu signed token' };
    }

    const decoded = Buffer.from(token, 'base64url').toString('utf-8');
    const parts = decoded.split(':');

    if (parts.length !== 4) {
      return { valid: false, error: 'Cấu trúc token không hợp lệ' };
    }

    const [maTaiLieuStr, maNguoiDungStr, expiresAtStr, signature] = parts;
    const maTaiLieu = Number(maTaiLieuStr);
    const maNguoiDung = Number(maNguoiDungStr);
    const expiresAt = Number(expiresAtStr);

    if (expectedDocId && maTaiLieu !== Number(expectedDocId)) {
      return { valid: false, error: 'Token không khớp với tài liệu này' };
    }

    // Kiểm tra hết hạn (sau 5 phút)
    const now = Math.floor(Date.now() / 1000);
    if (now > expiresAt) {
      return {
        valid: false,
        expired: true,
        error: 'Liên kết tải xuống đã hết hạn sau 5 phút. Vui lòng tạo lại liên kết mới!'
      };
    }

    // Kiểm tra chữ ký HMAC
    const expectedPayload = `${maTaiLieu}:${maNguoiDung}:${expiresAt}`;
    const expectedSignature = crypto
      .createHmac('sha256', SIGNED_SECRET)
      .update(expectedPayload)
      .digest('hex');

    if (signature !== expectedSignature) {
      return { valid: false, error: 'Chữ ký số không hợp lệ hoặc đã bị chỉnh sửa' };
    }

    return {
      valid: true,
      maTaiLieu,
      maNguoiDung,
      expiresAt
    };
  } catch (err) {
    return { valid: false, error: `Lỗi giải mã token: ${err.message}` };
  }
}

module.exports = {
  generateDownloadSignedToken,
  verifyDownloadSignedToken,
  EXPIRES_IN_SECONDS
};