const express = require('express');
const { sql, poolPromise } = require('../config/db');
const {
  requireFirebaseAuth,
  loadDbUser,
  requireAdmin
} = require('../middlewares/auth');

const router = express.Router();

/**
 * GET /api/admin/audit-logs
 * Tra cứu danh sách nhật ký kiểm toán hệ thống
 * Query: ?action=...&entity=...&search=...&limit=50&page=1
 */
router.get(
  '/',
  requireFirebaseAuth,
  loadDbUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const { action, entity, search } = req.query;
      const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
      const page = Math.max(Number(req.query.page) || 1, 1);
      const offset = (page - 1) * limit;

      const pool = await poolPromise;
      const request = pool.request();

      const conditions = [];

      if (action) {
        request.input('action', sql.VarChar(100), action);
        conditions.push('nk.hanh_dong = @action');
      }

      if (entity) {
        request.input('entity', sql.VarChar(50), entity);
        conditions.push('nk.loai_thuc_the = @entity');
      }

      if (search) {
        request.input('search', sql.NVarChar(255), `%${search}%`);
        conditions.push('(nk.chi_tiet LIKE @search OR u.ho_ten LIKE @search OR u.email LIKE @search)');
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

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
          nk.ip_address,
          nk.ngay_tao,
          u.email AS email_nguoi_thuc_hien,
          u.ho_ten AS ho_ten_nguoi_thuc_hien,
          u.vai_tro AS vai_tro_nguoi_thuc_hien
        FROM NHAT_KY_KIEM_TOAN nk
        JOIN NGUOI_DUNG u ON nk.ma_nguoi_thuc_hien = u.ma_nguoi_dung
        ${whereClause}
        ORDER BY nk.ngay_tao DESC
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
        total_pages: Math.ceil(totalRecords / limit)
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;