const { sql, poolPromise } = require('../config/db');

/**
 * Ghi lại nhật ký kiểm toán (Audit Log) cho các hành động quan trọng của Admin / Moderator
 * @param {Object} params
 * @param {number} params.ma_nguoi_thuc_hien ID người thực hiện hành động
 * @param {string} params.hanh_dong Tên hành động (vd: APPROVE_DOCUMENT, REJECT_DOCUMENT, LOCK_USER, ...)
 * @param {string} params.loai_thuc_the Loại thực thể (tai_lieu, nguoi_dung, thong_bao, gop_y, he_thong)
 * @param {number|null} [params.ma_thuc_the] ID thực thể bị tác động
 * @param {string|null} [params.chi_tiet] Chi tiết hoặc lý do
 * @param {string|null} [params.ip_address] Địa chỉ IP client
 */
async function recordAuditLog({
  ma_nguoi_thuc_hien,
  hanh_dong,
  loai_thuc_the,
  ma_thuc_the = null,
  chi_tiet = null,
  ip_address = null
}) {
  try {
    const pool = await poolPromise;
    await pool.request()
      .input('ma_nguoi_thuc_hien', sql.Int, ma_nguoi_thuc_hien)
      .input('hanh_dong', sql.VarChar(100), hanh_dong)
      .input('loai_thuc_the', sql.VarChar(50), loai_thuc_the)
      .input('ma_thuc_the', sql.Int, ma_thuc_the)
      .input('chi_tiet', sql.NVarChar(sql.MAX), typeof chi_tiet === 'object' ? JSON.stringify(chi_tiet) : chi_tiet)
      .input('ip_address', sql.VarChar(50), ip_address)
      .query(`
        INSERT INTO NHAT_KY_KIEM_TOAN (
          ma_nguoi_thuc_hien,
          hanh_dong,
          loai_thuc_the,
          ma_thuc_the,
          chi_tiet,
          ip_address,
          ngay_tao
        )
        VALUES (
          @ma_nguoi_thuc_hien,
          @hanh_dong,
          @loai_thuc_the,
          @ma_thuc_the,
          @chi_tiet,
          @ip_address,
          SYSUTCDATETIME()
        )
      `);
    console.log(`[AUDIT LOG] Đã ghi log: ${hanh_dong} trên ${loai_thuc_the} #${ma_thuc_the} bởi User #${ma_nguoi_thuc_hien}`);
  } catch (err) {
    console.error('[AUDIT LOG ERROR] Không thể ghi audit log:', err.message);
    // Không ném lỗi ra ngoài để tránh làm sập luồng chính của người dùng
  }
}

module.exports = {
  recordAuditLog
};