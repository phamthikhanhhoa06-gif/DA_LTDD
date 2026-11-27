const express = require('express');
const { sql, poolPromise } = require('../config/db');
const {
  requireFirebaseAuth,
  loadDbUser,
  requireAdmin
} = require('../middlewares/auth');
const { hasIpAddressColumn } = require('../utils/auditLogger');

const router = express.Router();

function buildAuditFilterQuery(request, queryParams) {
  const { action, entity, search, fromDate, toDate } = queryParams;
  const conditions = [];

  if (action) {
    request.input('action', sql.VarChar(100), String(action).trim());
    conditions.push('UPPER(nk.hanh_dong) = UPPER(@action)');
  }

  if (entity) {
    request.input('entity', sql.VarChar(50), String(entity).trim());
    conditions.push('LOWER(nk.loai_thuc_the) = LOWER(@entity)');
  }

  if (search) {
    request.input('search', sql.NVarChar(255), `%${String(search).trim()}%`);
    conditions.push(
      '(nk.chi_tiet LIKE @search OR nk.hanh_dong LIKE @search OR u.ho_ten LIKE @search OR u.email LIKE @search)'
    );
  }

  if (fromDate) {
    const parsedFrom = new Date(fromDate);
    if (!Number.isNaN(parsedFrom.getTime())) {
      request.input('fromDate', sql.DateTime2, parsedFrom);
      conditions.push('nk.ngay_tao >= @fromDate');
    }
  }

  if (toDate) {
    const parsedTo = new Date(toDate);
    if (!Number.isNaN(parsedTo.getTime())) {
      // Bao gồm trọn ngày kết thúc nếu truyền YYYY-MM-DD
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(toDate).trim())) {
        parsedTo.setUTCHours(23, 59, 59, 999);
      }
      request.input('toDate', sql.DateTime2, parsedTo);
      conditions.push('nk.ngay_tao <= @toDate');
    }
  }

  return conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
}

function escapeCsvCell(value) {
  const str = value == null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * GET /api/admin/audit-logs/export
 * Xuất nhật ký kiểm toán ra file CSV (UC-D18, UC-D19)
 */
router.get(
  '/export',
  requireFirebaseAuth,
  loadDbUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const pool = await poolPromise;
      const includeIp = await hasIpAddressColumn(pool);
      const request = pool.request();
      const whereClause = buildAuditFilterQuery(request, req.query);
      const ipSelect = includeIp ? 'nk.ip_address,' : 'CAST(NULL AS VARCHAR(50)) AS ip_address,';

      const result = await request.query(`
        SELECT TOP 2000
          nk.ma_nhat_ky,
          nk.ngay_tao,
          u.ho_ten AS ho_ten_nguoi_thuc_hien,
          u.email AS email_nguoi_thuc_hien,
          u.vai_tro AS vai_tro_nguoi_thuc_hien,
          nk.hanh_dong,
          nk.loai_thuc_the,
          nk.ma_thuc_the,
          nk.chi_tiet,
          ${ipSelect}
          nk.ma_nguoi_thuc_hien
        FROM NHAT_KY_KIEM_TOAN nk
        JOIN NGUOI_DUNG u ON nk.ma_nguoi_thuc_hien = u.ma_nguoi_dung
        ${whereClause}
        ORDER BY nk.ngay_tao DESC;
      `);

      const header = [
        'MaNhatKy',
        'ThoiGianUTC',
        'NguoiThucHien',
        'Email',
        'VaiTro',
        'HanhDong',
        'LoaiThucThe',
        'MaThucThe',
        'ChiTiet',
        'IP'
      ];

      const lines = [header.join(',')];
      for (const row of result.recordset || []) {
        lines.push([
          escapeCsvCell(row.ma_nhat_ky),
          escapeCsvCell(row.ngay_tao ? new Date(row.ngay_tao).toISOString() : ''),
          escapeCsvCell(row.ho_ten_nguoi_thuc_hien || ''),
          escapeCsvCell(row.email_nguoi_thuc_hien || ''),
          escapeCsvCell(row.vai_tro_nguoi_thuc_hien || ''),
          escapeCsvCell(row.hanh_dong || ''),
          escapeCsvCell(row.loai_thuc_the || ''),
          escapeCsvCell(row.ma_thuc_the ?? ''),
          escapeCsvCell(row.chi_tiet || ''),
          escapeCsvCell(row.ip_address || '')
        ].join(','));
      }

      // BOM UTF-8 để Excel mở tiếng Việt không bị lỗi font
      const csvContent = `\uFEFF${lines.join('\r\n')}`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="audit_logs.csv"');
      res.send(csvContent);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/admin/audit-logs
 * Tra cứu danh sách nhật ký kiểm toán hệ thống (UC-D18, UC-D19)
 * Query: ?action=...&entity=...&search=...&fromDate=...&toDate=...&limit=30&page=1
 */
router.get(
  '/',
  requireFirebaseAuth,
  loadDbUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
      const page = Math.max(Number(req.query.page) || 1, 1);
      const offset = (page - 1) * limit;

      const pool = await poolPromise;
      const includeIp = await hasIpAddressColumn(pool);
      const request = pool.request();
      const whereClause = buildAuditFilterQuery(request, req.query);
      const ipSelect = includeIp ? 'nk.ip_address,' : 'CAST(NULL AS VARCHAR(50)) AS ip_address,';

      request.input('offset', sql.Int, offset);
      request.input('limit', sql.Int, limit);

      const query = `
        SELECT
          nk.ma_nhat_ky,
          nk.ma_nguoi_thuc_hien,
          nk.hanh_dong,
          nk.loai_thuc_the,
          nk.ma_thuc_the,
          nk.chi_tiet,
          ${ipSelect}
          nk.ngay_tao,
          u.email AS email_nguoi_thuc_hien,
          u.ho_ten AS ho_ten_nguoi_thuc_hien,
          u.vai_tro AS vai_tro_nguoi_thuc_hien
        FROM NHAT_KY_KIEM_TOAN nk
        JOIN NGUOI_DUNG u ON nk.ma_nguoi_thuc_hien = u.ma_nguoi_dung
        ${whereClause}
        ORDER BY nk.ngay_tao DESC, nk.ma_nhat_ky DESC
        OFFSET @offset ROWS
        FETCH NEXT @limit ROWS ONLY;

        SELECT COUNT(*) AS total_records
        FROM NHAT_KY_KIEM_TOAN nk
        JOIN NGUOI_DUNG u ON nk.ma_nguoi_thuc_hien = u.ma_nguoi_dung
        ${whereClause};
      `;

      const result = await request.query(query);

      const items = result.recordsets[0] || [];
      const totalRecords = result.recordsets[1]?.[0]?.total_records || 0;

      res.json({
        items,
        page,
        limit,
        total: totalRecords,
        total_pages: Math.max(Math.ceil(totalRecords / limit), 1)
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
