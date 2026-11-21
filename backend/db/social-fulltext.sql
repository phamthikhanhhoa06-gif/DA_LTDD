USE StudentDocs;
GO

-- ============================================================
-- social-fulltext.sql — Full-Text Search cho Luồng C (Quy trình 5)
-- Tùy chọn: chỉ cần chạy khi muốn bật SOCIAL_FULLTEXT=true trong backend/.env.
-- Không chạy file này thì backend vẫn tìm kiếm bằng LIKE (mặc định).
--
-- Yêu cầu: SQL Server đã cài thành phần Full-Text Search
--   (SELECT FULLTEXTSERVICEPROPERTY('IsFullTextInstalled') phải trả về 1).
-- Idempotent: chạy lại nhiều lần không lỗi.
-- ============================================================

IF ISNULL(FULLTEXTSERVICEPROPERTY('IsFullTextInstalled'), 0) <> 1
BEGIN
    RAISERROR(N'SQL Server chưa cài Full-Text Search — bỏ qua file social-fulltext.sql (backend vẫn dùng LIKE).', 10, 1) WITH NOWAIT;
    SET NOEXEC ON;  -- bỏ qua các batch phía sau; được bật lại ở cuối file
END
GO

-- 1. Full-Text Catalog
IF NOT EXISTS (SELECT 1 FROM sys.fulltext_catalogs WHERE name = 'ftCatStudentDocs')
    CREATE FULLTEXT CATALOG ftCatStudentDocs;
GO

-- 2. Full-Text Index cho TAI_LIEU (tiêu đề, mô tả, tên giảng viên)
--    LANGUAGE 0 (neutral) + STOPLIST OFF: tách từ theo khoảng trắng/dấu câu,
--    không loại từ phổ biến — phù hợp tiếng Việt, vốn không có word breaker riêng.
IF NOT EXISTS (SELECT 1 FROM sys.fulltext_indexes WHERE object_id = OBJECT_ID('TAI_LIEU'))
BEGIN
    DECLARE @pkTaiLieu SYSNAME = (
        SELECT TOP 1 i.name FROM sys.indexes i
        WHERE i.object_id = OBJECT_ID('TAI_LIEU') AND i.is_primary_key = 1);

    EXEC (N'CREATE FULLTEXT INDEX ON TAI_LIEU
            (tieu_de LANGUAGE 0, mo_ta LANGUAGE 0, ten_giang_vien LANGUAGE 0)
            KEY INDEX ' + @pkTaiLieu + N'
            ON ftCatStudentDocs
            WITH CHANGE_TRACKING AUTO, STOPLIST = OFF');
END
GO

-- 3. Full-Text Index cho MON_HOC (tên môn, mã môn)
IF NOT EXISTS (SELECT 1 FROM sys.fulltext_indexes WHERE object_id = OBJECT_ID('MON_HOC'))
BEGIN
    DECLARE @pkMonHoc SYSNAME = (
        SELECT TOP 1 i.name FROM sys.indexes i
        WHERE i.object_id = OBJECT_ID('MON_HOC') AND i.is_primary_key = 1);

    EXEC (N'CREATE FULLTEXT INDEX ON MON_HOC
            (ten_mon LANGUAGE 0, ma_code_mon LANGUAGE 0)
            KEY INDEX ' + @pkMonHoc + N'
            ON ftCatStudentDocs
            WITH CHANGE_TRACKING AUTO, STOPLIST = OFF');
END
GO

SET NOEXEC OFF;
GO

-- Kiểm tra (chạy thủ công):
--   SELECT OBJECT_NAME(object_id) AS bang, is_enabled, change_tracking_state_desc
--   FROM sys.fulltext_indexes;
--   SELECT ma_tai_lieu, tieu_de FROM TAI_LIEU WHERE CONTAINS((tieu_de, mo_ta, ten_giang_vien), N'"co*" AND "so*"');
