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
 * Tổng hợp số liệu thống kê thực tế cho Dashboard Web Admin (UC-D12, UC-D13, UC-D14, UC-D15)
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
          SUM(CASE WHEN vai_tro = 'moderator' THEN 1 ELSE 0 END) AS moderator_users,
          SUM(CASE WHEN vai_tro = 'admin' THEN 1 ELSE 0 END) AS admin_users,
          SUM(CASE WHEN ma_truong IS NULL THEN 1 ELSE 0 END) AS unassigned_users
        FROM NGUOI_DUNG;
      `;

      // 2. Thống kê Tài liệu & Lượt xem, Lượt tải (chỉ tính tài liệu chưa xóa mềm)
      const docStatsQuery = `
        SELECT
          SUM(CASE WHEN da_xoa = 0 THEN 1 ELSE 0 END) AS total_documents,
          SUM(CASE WHEN da_xoa = 1 THEN 1 ELSE 0 END) AS deleted_documents,
          SUM(CASE WHEN trang_thai = 'approved' AND da_xoa = 0 THEN 1 ELSE 0 END) AS approved_documents,
          SUM(CASE WHEN trang_thai = 'pending' AND da_xoa = 0 THEN 1 ELSE 0 END) AS pending_documents,
          SUM(CASE WHEN trang_thai = 'rejected' AND da_xoa = 0 THEN 1 ELSE 0 END) AS rejected_documents,
          SUM(CASE WHEN trang_thai = 'hidden' AND da_xoa = 0 THEN 1 ELSE 0 END) AS hidden_documents,
          COALESCE(SUM(CASE WHEN da_xoa = 0 THEN luot_tai ELSE 0 END), 0) AS total_downloads,
          COALESCE(SUM(CASE WHEN da_xoa = 0 THEN luot_xem ELSE 0 END), 0) AS total_views
        FROM TAI_LIEU;
      `;

      // 2b. Tổng lượt tải được ghi nhận trong bảng LICH_SU_TAI
      const downloadHistoryQuery = `
        SELECT COUNT(*) AS download_history_count
        FROM LICH_SU_TAI;
      `;

      // 3. Top 5 tài liệu tải nhiều nhất (UC-D14)
      const topDocsQuery = `
        SELECT TOP 5
          tl.ma_tai_lieu,
          tl.tieu_de,
          tl.luot_tai,
          tl.luot_xem,
          tl.diem_danh_gia_tb,
          tl.so_luot_danh_gia,
          tl.dinh_dang_file,
          mh.ten_mon,
          CASE WHEN tl.dang_an_danh = 1 THEN N'Người dùng ẩn danh' ELSE u.ho_ten END AS ten_tac_gia
        FROM TAI_LIEU tl
        LEFT JOIN MON_HOC mh ON tl.ma_mon_hoc = mh.ma_mon_hoc
        LEFT JOIN NGUOI_DUNG u ON tl.ma_nguoi_dang = u.ma_nguoi_dung
        WHERE tl.trang_thai = 'approved' AND tl.da_xoa = 0
        ORDER BY tl.luot_tai DESC, tl.luot_xem DESC, tl.ngay_tao DESC;
      `;

      // 4. Top 5 môn học có nhiều tài liệu & lượt tải nhất (UC-D15)
      // Chỉ xếp hạng các môn đã có ít nhất 1 tài liệu được duyệt
      const topSubjectsQuery = `
        SELECT TOP 5
          mh.ma_mon_hoc,
          mh.ten_mon,
          mh.ma_code_mon,
          th.ten_truong,
          COUNT(tl.ma_tai_lieu) AS document_count,
          COALESCE(SUM(tl.luot_tai), 0) AS total_downloads,
          COALESCE(SUM(tl.luot_xem), 0) AS total_views
        FROM MON_HOC mh
        LEFT JOIN TRUONG_HOC th ON mh.ma_truong = th.ma_truong
        INNER JOIN TAI_LIEU tl ON mh.ma_mon_hoc = tl.ma_mon_hoc AND tl.da_xoa = 0 AND tl.trang_thai = 'approved'
        GROUP BY mh.ma_mon_hoc, mh.ten_mon, mh.ma_code_mon, th.ten_truong
        HAVING COUNT(tl.ma_tai_lieu) > 0
        ORDER BY COALESCE(SUM(tl.luot_tai), 0) DESC, COUNT(tl.ma_tai_lieu) DESC;
      `;

      // 5. Thống kê tài liệu tải lên theo 6 tháng gần nhất
      const monthlyTrendsQuery = `
        SELECT
          FORMAT(ngay_tao, 'yyyy-MM') AS month_label,
          COUNT(*) AS count
        FROM TAI_LIEU
        WHERE da_xoa = 0 AND ngay_tao >= DATEADD(MONTH, -6, GETUTCDATE())
        GROUP BY FORMAT(ngay_tao, 'yyyy-MM')
        ORDER BY month_label ASC;
      `;

      // 6. Thống kê Góp ý (Feedback)
      const feedbackStatsQuery = `
        SELECT
          COUNT(*) AS total_feedback,
          SUM(CASE WHEN trang_thai = 'pending' THEN 1 ELSE 0 END) AS pending_feedback,
          SUM(CASE WHEN trang_thai = 'processing' THEN 1 ELSE 0 END) AS processing_feedback,
          SUM(CASE WHEN trang_thai IN ('pending', 'processing') THEN 1 ELSE 0 END) AS open_feedback,
          SUM(CASE WHEN trang_thai = 'resolved' THEN 1 ELSE 0 END) AS resolved_feedback
        FROM GOP_Y;
      `;

      // 7. Thống kê Báo cáo vi phạm chờ xử lý
      const reportStatsQuery = `
        SELECT
          COUNT(*) AS total_reports,
          SUM(CASE WHEN trang_thai = 'pending' THEN 1 ELSE 0 END) AS pending_reports,
          SUM(CASE WHEN trang_thai = 'resolved' THEN 1 ELSE 0 END) AS resolved_reports
        FROM BAO_CAO_VI_PHAM;
      `;

      // 8. Tổng quan danh sách trường & số tài khoản / sinh viên theo trường
      const schoolsOverviewQuery = `
        SELECT
          th.ma_truong,
          th.ten_truong,
          th.ma_code,
          th.mien_email_edu,
          COUNT(DISTINCT k.ma_khoa) AS so_khoa,
          COUNT(DISTINCT nd.ma_nguoi_dung) AS so_nguoi_dung,
          COUNT(DISTINCT CASE WHEN nd.vai_tro = 'student' THEN nd.ma_nguoi_dung END) AS so_sinh_vien
        FROM TRUONG_HOC th
        LEFT JOIN KHOA k ON th.ma_truong = k.ma_truong
        LEFT JOIN NGUOI_DUNG nd ON th.ma_truong = nd.ma_truong
        GROUP BY th.ma_truong, th.ten_truong, th.ma_code, th.mien_email_edu
        ORDER BY COUNT(DISTINCT nd.ma_nguoi_dung) DESC, th.ten_truong ASC;
      `;

      // 9. 5 bản ghi Nhật ký kiểm toán mới nhất & tổng số bản ghi
      const recentAuditQuery = `
        SELECT TOP 5
          nk.ma_nhat_ky,
          nk.hanh_dong,
          nk.loai_thuc_the,
          nk.ma_thuc_the,
          nk.chi_tiet,
          nk.ngay_tao,
          u.ho_ten AS ho_ten_nguoi_thuc_hien,
          u.email AS email_nguoi_thuc_hien,
          u.vai_tro AS vai_tro_nguoi_thuc_hien
        FROM NHAT_KY_KIEM_TOAN nk
        JOIN NGUOI_DUNG u ON nk.ma_nguoi_thuc_hien = u.ma_nguoi_dung
        ORDER BY nk.ngay_tao DESC, nk.ma_nhat_ky DESC;

        SELECT COUNT(*) AS total_audit_logs FROM NHAT_KY_KIEM_TOAN;
      `;

      const runSafeQuery = (label, queryText, fallback) =>
        pool.request().query(queryText).catch((err) => {
          console.error(`[ADMIN STATS] Lỗi truy vấn ${label}:`, err.message);
          return fallback;
        });

      const [
        userRes,
        docRes,
        downloadHistRes,
        topDocsRes,
        topSubjectsRes,
        trendsRes,
        feedbackRes,
        reportRes,
        schoolsRes,
        auditRes
      ] = await Promise.all([
        runSafeQuery('userStats', userStatsQuery, { recordset: [{}] }),
        runSafeQuery('docStats', docStatsQuery, { recordset: [{}] }),
        runSafeQuery('downloadHistory', downloadHistoryQuery, { recordset: [{ download_history_count: 0 }] }),
        runSafeQuery('topDocs', topDocsQuery, { recordset: [] }),
        runSafeQuery('topSubjects', topSubjectsQuery, { recordset: [] }),
        runSafeQuery('monthlyTrends', monthlyTrendsQuery, { recordset: [] }),
        runSafeQuery('feedbackStats', feedbackStatsQuery, { recordset: [{}] }),
        runSafeQuery('reportStats', reportStatsQuery, { recordset: [{}] }),
        runSafeQuery('schoolsOverview', schoolsOverviewQuery, { recordset: [] }),
        runSafeQuery('recentAudit', recentAuditQuery, { recordsets: [[], [{ total_audit_logs: 0 }]] })
      ]);

      const userStats = userRes.recordset[0] || {};
      const docStats = docRes.recordset[0] || {};
      const downloadHistoryCount = Number(downloadHistRes.recordset?.[0]?.download_history_count || 0);
      const feedbackStats = feedbackRes.recordset[0] || {};
      const reportStats = reportRes.recordset[0] || {};
      const schoolsOverview = schoolsRes.recordset || [];
      const recentAuditLogs = auditRes.recordsets?.[0] || [];
      const totalAuditLogs = Number(auditRes.recordsets?.[1]?.[0]?.total_audit_logs || 0);

      res.json({
        summary: {
          total_users: Number(userStats.total_users || 0),
          active_users: Number(userStats.active_users || 0),
          locked_users: Number(userStats.locked_users || 0),
          verified_users: Number(userStats.verified_users || 0),
          student_users: Number(userStats.student_users || 0),
          moderator_users: Number(userStats.moderator_users || 0),
          admin_users: Number(userStats.admin_users || 0),
          unassigned_users: Number(userStats.unassigned_users || 0),
          total_schools: schoolsOverview.length,
          total_documents: Number(docStats.total_documents || 0),
          deleted_documents: Number(docStats.deleted_documents || 0),
          approved_documents: Number(docStats.approved_documents || 0),
          pending_documents: Number(docStats.pending_documents || 0),
          rejected_documents: Number(docStats.rejected_documents || 0),
          hidden_documents: Number(docStats.hidden_documents || 0),
          total_downloads: Number(docStats.total_downloads || 0),
          download_history_count: downloadHistoryCount,
          total_views: Number(docStats.total_views || 0),
          pending_reports: Number(reportStats.pending_reports || 0),
          total_reports: Number(reportStats.total_reports || 0),
          pending_feedback: Number(feedbackStats.pending_feedback || 0),
          processing_feedback: Number(feedbackStats.processing_feedback || 0),
          open_feedback: Number(feedbackStats.open_feedback || 0),
          total_feedback: Number(feedbackStats.total_feedback || 0),
          total_audit_logs: totalAuditLogs
        },
        user_breakdown: userStats,
        doc_breakdown: docStats,
        top_documents: topDocsRes.recordset || [],
        top_subjects: topSubjectsRes.recordset || [],
        monthly_trends: trendsRes.recordset || [],
        schools_overview: schoolsOverview,
        recent_audit_logs: recentAuditLogs
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
