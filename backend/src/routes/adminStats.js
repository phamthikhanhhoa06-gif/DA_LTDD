const express = require('express');
const { sql, poolPromise } = require('../config/db');
const {
  requireFirebaseAuth,
  loadDbUser,
  requireAdmin
} = require('../middlewares/auth');

const router = express.Router();

/**
 * GET /api/admin/stats/dashboard
 * Tổng hợp số liệu thống kê cho Dashboard Web Admin
 */
router.get(
  '/dashboard',
  requireFirebaseAuth,
  loadDbUser,
  requireAdmin,
  async (req, res, next) => {
    try {
      const pool = await poolPromise;

      // 1. Thống kê User
      const userStatsQuery = `
        SELECT 
          COUNT(*) AS total_users,
          SUM(CASE WHEN trang_thai_tai_khoan = 'active' THEN 1 ELSE 0 END) AS active_users,
          SUM(CASE WHEN trang_thai_tai_khoan = 'locked' THEN 1 ELSE 0 END) AS locked_users,
          SUM(CASE WHEN trang_thai_xac_thuc = 'verified' THEN 1 ELSE 0 END) AS verified_users,
          SUM(CASE WHEN trang_thai_xac_thuc = 'unverified' THEN 1 ELSE 0 END) AS unverified_users,
          SUM(CASE WHEN vai_tro = 'student' THEN 1 ELSE 0 END) AS student_users,
          SUM(CASE WHEN vai_tro = 'admin' THEN 1 ELSE 0 END) AS admin_users
        FROM NGUOI_DUNG;
      `;

      // 2. Thống kê Tài liệu & Lượt xem, Lượt tải
      const docStatsQuery = `
        SELECT 
          COUNT(*) AS total_documents,
          SUM(CASE WHEN trang_thai = 'approved' AND da_xoa = 0 THEN 1 ELSE 0 END) AS approved_documents,
          SUM(CASE WHEN trang_thai = 'pending' AND da_xoa = 0 THEN 1 ELSE 0 END) AS pending_documents,
          SUM(CASE WHEN trang_thai = 'rejected' AND da_xoa = 0 THEN 1 ELSE 0 END) AS rejected_documents,
          SUM(CASE WHEN trang_thai = 'hidden' OR da_xoa = 1 THEN 1 ELSE 0 END) AS hidden_documents,
          COALESCE(SUM(luot_tai), 0) AS total_downloads,
          COALESCE(SUM(luot_xem), 0) AS total_views
        FROM TAI_LIEU;
      `;

      // 3. Top 5 tài liệu tải nhiều nhất
      const topDocsQuery = `
        SELECT TOP 5
          tl.ma_tai_lieu,
          tl.tieu_de,
          tl.luot_tai,
          tl.luot_xem,
          tl.diem_danh_gia_tb,
          tl.so_luot_danh_gia,
          mh.ten_mon,
          u.ho_ten AS ten_tac_gia
        FROM TAI_LIEU tl
        LEFT JOIN MON_HOC mh ON tl.ma_mon_hoc = mh.ma_mon_hoc
        LEFT JOIN NGUOI_DUNG u ON tl.ma_nguoi_dang = u.ma_nguoi_dung
        WHERE tl.trang_thai = 'approved' AND tl.da_xoa = 0
        ORDER BY tl.luot_tai DESC, tl.luot_xem DESC;
      `;

      // 4. Top 5 môn học có nhiều tài liệu nhất
      const topSubjectsQuery = `
        SELECT TOP 5
          mh.ma_mon_hoc,
          mh.ten_mon,
          COUNT(tl.ma_tai_lieu) AS document_count
        FROM MON_HOC mh
        LEFT JOIN TAI_LIEU tl ON mh.ma_mon_hoc = tl.ma_mon_hoc AND tl.da_xoa = 0
        GROUP BY mh.ma_mon_hoc, mh.ten_mon
        ORDER BY COUNT(tl.ma_tai_lieu) DESC;
      `;

      // 5. Thống kê tài liệu tải lên theo 6 tháng gần nhất (để vẽ biểu đồ xu hướng)
      const monthlyTrendsQuery = `
        SELECT 
          FORMAT(ngay_tao, 'yyyy-MM') AS month_label,
          COUNT(*) AS count
        FROM TAI_LIEU
        WHERE ngay_tao >= DATEADD(MONTH, -6, GETUTCDATE())
        GROUP BY FORMAT(ngay_tao, 'yyyy-MM')
        ORDER BY month_label ASC;
      `;

      // 6. Thống kê Góp ý (Feedback)
      const feedbackStatsQuery = `
        SELECT 
          COUNT(*) AS total_feedback,
          SUM(CASE WHEN trang_thai = 'pending' THEN 1 ELSE 0 END) AS pending_feedback,
          SUM(CASE WHEN trang_thai = 'resolved' THEN 1 ELSE 0 END) AS resolved_feedback
        FROM GOP_Y;
      `;

      // Chạy song song các query
      const [
        userRes,
        docRes,
        topDocsRes,
        topSubjectsRes,
        trendsRes,
        feedbackRes
      ] = await Promise.all([
        pool.request().query(userStatsQuery).catch(() => ({ recordset: [{}] })),
        pool.request().query(docStatsQuery).catch(() => ({ recordset: [{}] })),
        pool.request().query(topDocsQuery).catch(() => ({ recordset: [] })),
        pool.request().query(topSubjectsQuery).catch(() => ({ recordset: [] })),
        pool.request().query(monthlyTrendsQuery).catch(() => ({ recordset: [] })),
        pool.request().query(feedbackStatsQuery).catch(() => ({ recordset: [{}] }))
      ]);

      const userStats = userRes.recordset[0] || {};
      const docStats = docRes.recordset[0] || {};
      const feedbackStats = feedbackRes.recordset[0] || {};

      res.json({
        summary: {
          total_users: Number(userStats.total_users || 0),
          active_users: Number(userStats.active_users || 0),
          verified_users: Number(userStats.verified_users || 0),
          total_documents: Number(docStats.total_documents || 0),
          approved_documents: Number(docStats.approved_documents || 0),
          pending_documents: Number(docStats.pending_documents || 0),
          total_downloads: Number(docStats.total_downloads || 0),
          total_views: Number(docStats.total_views || 0),
          pending_feedback: Number(feedbackStats.pending_feedback || 0)
        },
        user_breakdown: userStats,
        doc_breakdown: docStats,
        top_documents: topDocsRes.recordset || [],
        top_subjects: topSubjectsRes.recordset || [],
        monthly_trends: trendsRes.recordset || []
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;