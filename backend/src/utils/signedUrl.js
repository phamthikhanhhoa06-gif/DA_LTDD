const crypto = require('crypto');

const SIGNED_SECRET = process.env.SIGNED_URL_SECRET || 'studentdocs_signed_secret_key_2026';
const EXPIRES_IN_SECONDS = 5 * 60; // 5 phút (300 giây) - UC11.1 / UC-D23

/**
 * Sinh Signed Token tải file có thời hạn 5 phút
 * @param {number} maTaiLieu ID tài liệu
 * @param {number} maNguoiDung ID người dùng yêu cầu tải
 * @param {Object} [options]
 * @param {boolean} [options.autoCount=true] Có tự tăng luot_tai khi truy cập /download-file hay để client gọi /download-complete
 * @returns {{ token: string, expiresAt: number, expiresInSeconds: number }}
 */
function generateDownloadSignedToken(maTaiLieu, maNguoiDung, { autoCount = true } = {}) {
  const expiresAt = Math.floor(Date.now() / 1000) + EXPIRES_IN_SECONDS;
  const countFlag = autoCount ? '1' : '0';
  const payload = `${maTaiLieu}:${maNguoiDung}:${expiresAt}:${countFlag}`;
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
 * Hỗ trợ cả định dạng mới (5 phần có autoCount) lẫn định dạng cũ (4 phần).
 * @param {string} token Chuỗi token nhận được từ URL
 * @param {number|null} [expectedDocId] ID tài liệu mong đợi (tùy chọn)
 */
function verifyDownloadSignedToken(token, expectedDocId = null) {
  try {
    if (!token) {
      return { valid: false, error: 'Thiếu signed token' };
    }

    const decoded = Buffer.from(token, 'base64url').toString('utf-8');
    const parts = decoded.split(':');

    if (parts.length !== 4 && parts.length !== 5) {
      return { valid: false, error: 'Cấu trúc token không hợp lệ' };
    }

    let maTaiLieuStr;
    let maNguoiDungStr;
    let expiresAtStr;
    let autoCount = true;
    let signature;
    let expectedPayload;

    if (parts.length === 5) {
      let countFlag;
      [maTaiLieuStr, maNguoiDungStr, expiresAtStr, countFlag, signature] = parts;
      autoCount = countFlag === '1';
      expectedPayload = `${maTaiLieuStr}:${maNguoiDungStr}:${expiresAtStr}:${countFlag}`;
    } else {
      [maTaiLieuStr, maNguoiDungStr, expiresAtStr, signature] = parts;
      expectedPayload = `${maTaiLieuStr}:${maNguoiDungStr}:${expiresAtStr}`;
    }

    const maTaiLieu = Number(maTaiLieuStr);
    const maNguoiDung = Number(maNguoiDungStr);
    const expiresAt = Number(expiresAtStr);

    if (!Number.isInteger(maTaiLieu) || !Number.isInteger(maNguoiDung) || !Number.isFinite(expiresAt)) {
      return { valid: false, error: 'Dữ liệu token không hợp lệ' };
    }

    if (expectedDocId && maTaiLieu !== Number(expectedDocId)) {
      return { valid: false, error: 'Token không khớp với tài liệu này' };
    }

    // Kiểm tra chữ ký HMAC bằng timingSafeEqual để chống timing attack
    const expectedSignature = crypto
      .createHmac('sha256', SIGNED_SECRET)
      .update(expectedPayload)
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'utf-8');
    const expectedBuf = Buffer.from(expectedSignature, 'utf-8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return { valid: false, error: 'Chữ ký số không hợp lệ hoặc đã bị chỉnh sửa' };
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

    return {
      valid: true,
      maTaiLieu,
      maNguoiDung,
      expiresAt,
      autoCount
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
