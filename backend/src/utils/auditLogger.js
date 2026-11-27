const { sql, poolPromise } = require('../config/db');

let cachedHasIpAddress = null;

async function hasIpAddressColumn(pool) {
  if (cachedHasIpAddress !== null) return cachedHasIpAddress;
  try {
    const check = await pool.request().query(`
      SELECT COL_LENGTH('NHAT_KY_KIEM_TOAN', 'ip_address') AS col_len
    `);
    cachedHasIpAddress = check.recordset[0]?.col_len != null;
  } catch (_) {
    cachedHasIpAddress = false;
  }
  return cachedHasIpAddress;
}

/**
 * Ghi lại nhật ký kiểm toán (Audit Log) cho các hành động quan trọng của Admin / Moderator (UC11.3 / UC-D20)
 * Bọc trong try...catch an toàn để lỗi ghi log không ảnh hưởng luồng nghiệp vụ chính.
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
    const includeIp = await hasIpAddressColumn(pool);
    const normalizedAction = String(hanh_dong || '').trim().toUpperCase();
    const detailText =
      chi_tiet == null
        ? null
        : typeof chi_tiet === 'object'
          ? JSON.stringify(chi_tiet)
          : String(chi_tiet);

    const request = pool.request()
      .input('ma_nguoi_thuc_hien', sql.Int, ma_nguoi_thuc_hien)
      .input('hanh_dong', sql.VarChar(100), normalizedAction)
      .input('loai_thuc_the', sql.VarChar(50), loai_thuc_the)
      .input('ma_thuc_the', sql.Int, ma_thuc_the)
      .input('chi_tiet', sql.NVarChar(sql.MAX), detailText);

    if (includeIp) {
      request.input('ip_address', sql.VarChar(50), ip_address ? String(ip_address).slice(0, 50) : null);
      await request.query(`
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
    } else {
      await request.query(`
        INSERT INTO NHAT_KY_KIEM_TOAN (
          ma_nguoi_thuc_hien,
          hanh_dong,
          loai_thuc_the,
          ma_thuc_the,
          chi_tiet,
          ngay_tao
        )
        VALUES (
          @ma_nguoi_thuc_hien,
          @hanh_dong,
          @loai_thuc_the,
          @ma_thuc_the,
          @chi_tiet,
          SYSUTCDATETIME()
        )
      `);
    }

    console.log(`[AUDIT LOG] Đã ghi log: ${normalizedAction} trên ${loai_thuc_the} #${ma_thuc_the ?? 'null'} bởi User #${ma_nguoi_thuc_hien}`);
  } catch (err) {
    console.error('[AUDIT LOG ERROR] Không thể ghi audit log:', err.message);
    // Không ném lỗi ra ngoài để tránh làm gián đoạn thao tác chính
  }
}

module.exports = {
  recordAuditLog,
  hasIpAddressColumn
};
