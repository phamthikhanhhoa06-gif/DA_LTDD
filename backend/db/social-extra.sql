USE StudentDocs;
GO

-- Filtered index yêu cầu các tùy chọn này (sqlcmd mặc định QUOTED_IDENTIFIER OFF)
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

-- ============================================================
-- social-extra.sql — Luồng C (Quy trình 8): trigger tự ẩn tài liệu bị báo cáo
-- Idempotent: chạy lại nhiều lần không lỗi (DROP rồi CREATE).
--
-- Chạy SAU social-tables.sql (cần bảng BAO_CAO_VI_PHAM và TAI_LIEU).
--
-- Phân công giữa trigger và backend (routes/social.js, POST /reports):
--   • Trigger CHỈ đổi TAI_LIEU.trang_thai 'approved' → 'hidden' khi đủ ngưỡng,
--     để dữ liệu nhất quán dù báo cáo được chèn từ đâu.
--   • Trigger KHÔNG ghi NHAT_KY_KIEM_TOAN và KHÔNG tạo THONG_BAO.
--     Backend luôn ghi nhật ký AUTO_HIDE_DOCUMENT + thông báo reported_hidden
--     đúng một lần cho mỗi đợt báo cáo (có NOT EXISTS chống ghi trùng), dù trigger
--     đã ẩn trước hay chưa cài trigger (khi đó backend tự UPDATE làm fallback).
-- Ngưỡng 3 phải khớp REPORT_HIDE_THRESHOLD trong backend/src/routes/social.js.
-- ============================================================

IF OBJECT_ID('TR_BAOCAO_TU_AN_TAI_LIEU', 'TR') IS NOT NULL
    DROP TRIGGER TR_BAOCAO_TU_AN_TAI_LIEU;
GO

CREATE TRIGGER TR_BAOCAO_TU_AN_TAI_LIEU
ON BAO_CAO_VI_PHAM
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE tl
    SET tl.trang_thai = 'hidden',
        tl.ngay_cap_nhat = SYSUTCDATETIME()
    FROM TAI_LIEU tl
    INNER JOIN (
        SELECT DISTINCT ma_tai_lieu
        FROM inserted
        WHERE ma_tai_lieu IS NOT NULL
    ) i ON tl.ma_tai_lieu = i.ma_tai_lieu
    WHERE tl.trang_thai = 'approved'      -- không đụng pending/rejected/hidden
      AND tl.da_xoa = 0
      AND (
          -- đếm DISTINCT người báo cáo còn pending: 1 người không thể tự đẩy đủ ngưỡng,
          -- báo cáo đã xử lý ("giữ nguyên") không tính lại
          SELECT COUNT(DISTINCT bc.ma_nguoi_bao_cao)
          FROM BAO_CAO_VI_PHAM bc
          WHERE bc.ma_tai_lieu = tl.ma_tai_lieu
            AND bc.trang_thai = 'pending'
      ) >= 3;
END;
GO

-- ============================================================
-- Chặn báo cáo trùng: 1 người chỉ báo cáo 1 lần / 1 đối tượng.
-- (Đã có trong social-tables.sql; tạo lại ở đây nếu DB được dựng từ bản cũ
--  chưa có — chạy lại nhiều lần không lỗi. Nếu DB đã có báo cáo trùng thì
--  CREATE INDEX báo lỗi: xóa các dòng trùng rồi chạy lại.)
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_BAOCAO_NGUOI_TAILIEU'
               AND object_id = OBJECT_ID('BAO_CAO_VI_PHAM'))
    CREATE UNIQUE INDEX UQ_BAOCAO_NGUOI_TAILIEU
        ON BAO_CAO_VI_PHAM(ma_nguoi_bao_cao, ma_tai_lieu)
        WHERE ma_tai_lieu IS NOT NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_BAOCAO_NGUOI_BINHLUAN'
               AND object_id = OBJECT_ID('BAO_CAO_VI_PHAM'))
    CREATE UNIQUE INDEX UQ_BAOCAO_NGUOI_BINHLUAN
        ON BAO_CAO_VI_PHAM(ma_nguoi_bao_cao, ma_binh_luan)
        WHERE ma_binh_luan IS NOT NULL;
GO
