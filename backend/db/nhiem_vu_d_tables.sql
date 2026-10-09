-- ============================================================================
-- PHẦN D: THIẾT KẾ CƠ SỞ DỮ LIỆU BỔ SUNG CHO HỆ THỐNG STUDENT DOCS
-- BẢNG: THONG_BAO, GOP_Y, NHAT_KY_KIEM_TOAN
-- Hệ quản trị CSDL: Microsoft SQL Server (MSSQL)
-- ============================================================================

USE StudentDocs;
GO

-- ============================================================================
-- 1. BẢNG THONG_BAO (Quản lý và phân phối thông báo In-app)
-- ============================================================================
-- Mục đích:
--   Lưu trữ các thông báo gửi tới từng người dùng cụ thể:
--   - Kết quả duyệt tài liệu (approved, rejected)
--   - Có bình luận mới trong tài liệu của bạn (new_comment)
--   - Tài liệu bị người khác báo cáo hoặc bị ẩn bởi Admin (reported_hidden)
--   - Thông báo chung phát đi từ Admin / Hệ thống (admin_announcement)
-- Hỗ trợ cơ chế Deep-link bằng cặp cột (loai_tham_chieu, ma_tham_chieu).
-- ============================================================================

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'THONG_BAO')
BEGIN
    CREATE TABLE THONG_BAO (
        ma_thong_bao INT IDENTITY(1,1) PRIMARY KEY,
        ma_nguoi_dung INT NOT NULL,
        
        -- Phân loại: 'approved', 'rejected', 'new_comment', 'reported_hidden', 'admin_announcement', 'system'
        loai_thong_bao VARCHAR(50) NOT NULL,
        
        tieu_de NVARCHAR(255) NOT NULL,
        noi_dung NVARCHAR(MAX) NOT NULL,
        
        -- Dùng cho Deep-link: 'tai_lieu', 'binh_luan', 'gop_y', 'url', 'none'
        loai_tham_chieu VARCHAR(50) NULL DEFAULT 'tai_lieu',
        ma_tham_chieu INT NULL, -- ID của thực thể để app mở màn hình tương ứng
        
        da_doc BIT NOT NULL DEFAULT 0,
        ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        ngay_doc DATETIME2 NULL,

        CONSTRAINT FK_THONGBAO_NGUOIDUNG
            FOREIGN KEY (ma_nguoi_dung)
            REFERENCES NGUOI_DUNG(ma_nguoi_dung)
            ON DELETE CASCADE
    );

    CREATE INDEX IX_THONGBAO_USER_DOC ON THONG_BAO(ma_nguoi_dung, da_doc);
    CREATE INDEX IX_THONGBAO_USER_DATE ON THONG_BAO(ma_nguoi_dung, ngay_tao DESC);
    PRINT 'Đã tạo bảng THONG_BAO thành công.';
END
ELSE
BEGIN
    PRINT 'Bảng THONG_BAO đã tồn tại.';
END
GO

-- ============================================================================
-- 2. BẢNG GOP_Y (Tiếp nhận phản hồi và góp ý của sinh viên)
-- ============================================================================
-- Mục đích:
--   Sinh viên gửi phản hồi trải nghiệm, báo cáo lỗi app, góp ý bổ sung tính năng...
--   Có thể đính kèm ảnh chụp màn hình minh họa.
--   Admin có thể theo dõi, xử lý và phản hồi lại cho sinh viên.
-- ============================================================================

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'GOP_Y')
BEGIN
    CREATE TABLE GOP_Y (
        ma_gop_y INT IDENTITY(1,1) PRIMARY KEY,
        ma_nguoi_dung INT NOT NULL,
        
        -- Loại vấn đề: 'bug' (báo lỗi), 'ui_ux' (giao diện), 'content' (nội dung), 'account' (tài khoản), 'suggestion' (đề xuất), 'other' (khác)
        loai_van_de NVARCHAR(100) NOT NULL,
        
        tieu_de NVARCHAR(255) NULL,
        mo_ta NVARCHAR(MAX) NOT NULL,
        link_hinh_anh NVARCHAR(1000) NULL,
        
        -- Trạng thái: 'pending' (chờ xử lý), 'processing' (đang xử lý), 'resolved' (đã giải quyết), 'closed' (đã đóng)
        trang_thai VARCHAR(30) NOT NULL DEFAULT 'pending',
        
        phan_hoi_admin NVARCHAR(MAX) NULL,
        ma_nguoi_phan_hoi INT NULL,
        
        ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        ngay_cap_nhat DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

        CONSTRAINT FK_GOPY_NGUOIDUNG
            FOREIGN KEY (ma_nguoi_dung)
            REFERENCES NGUOI_DUNG(ma_nguoi_dung),

        CONSTRAINT FK_GOPY_NGUOIPHANHOI
            FOREIGN KEY (ma_nguoi_phan_hoi)
            REFERENCES NGUOI_DUNG(ma_nguoi_dung),

        CONSTRAINT CK_GOPY_TRANGTHAI
            CHECK (trang_thai IN ('pending', 'processing', 'resolved', 'closed'))
    );

    CREATE INDEX IX_GOPY_USER ON GOP_Y(ma_nguoi_dung);
    CREATE INDEX IX_GOPY_STATUS ON GOP_Y(trang_thai);
    PRINT 'Đã tạo bảng GOP_Y thành công.';
END
ELSE
BEGIN
    PRINT 'Bảng GOP_Y đã tồn tại.';
END
GO

-- ============================================================================
-- 3. BẢNG NHAT_KY_KIEM_TOAN (Audit Log ghi lại mọi hoạt động của Admin/Mod)
-- ============================================================================
-- Mục đích:
--   Đảm bảo tính minh bạch và an toàn hệ thống.
--   Ghi nhận chi tiết: ai đã duyệt tài liệu, từ chối tài liệu, khóa tài khoản,
--   ẩn bài viết vi phạm, phát thông báo hệ thống, cấu hình ứng dụng...
-- ============================================================================

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'NHAT_KY_KIEM_TOAN')
BEGIN
    CREATE TABLE NHAT_KY_KIEM_TOAN (
        ma_nhat_ky INT IDENTITY(1,1) PRIMARY KEY,
        ma_nguoi_thuc_hien INT NOT NULL,
        
        -- Hành động: 'APPROVE_DOCUMENT', 'REJECT_DOCUMENT', 'HIDE_DOCUMENT', 'DELETE_DOCUMENT', 'LOCK_USER', 'UNLOCK_USER', 'SEND_GLOBAL_NOTIFICATION', 'RESOLVE_FEEDBACK', v.v.
        hanh_dong VARCHAR(100) NOT NULL,
        
        -- Loại thực thể bị tác động: 'tai_lieu', 'nguoi_dung', 'thong_bao', 'gop_y', 'he_thong'
        loai_thuc_the VARCHAR(50) NOT NULL,
        ma_thuc_the INT NULL,
        
        chi_tiet NVARCHAR(MAX) NULL,
        ip_address VARCHAR(50) NULL,
        ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

        CONSTRAINT FK_NHATKY_NGUOIDUNG
            FOREIGN KEY (ma_nguoi_thuc_hien)
            REFERENCES NGUOI_DUNG(ma_nguoi_dung)
    );

    CREATE INDEX IX_NHATKY_ACTION ON NHAT_KY_KIEM_TOAN(hanh_dong);
    CREATE INDEX IX_NHATKY_ENTITY ON NHAT_KY_KIEM_TOAN(loai_thuc_the, ma_thuc_the);
    CREATE INDEX IX_NHATKY_DATE ON NHAT_KY_KIEM_TOAN(ngay_tao DESC);
    PRINT 'Đã tạo bảng NHAT_KY_KIEM_TOAN thành công.';
END
ELSE
BEGIN
    PRINT 'Bảng NHAT_KY_KIEM_TOAN đã tồn tại.';
END
GO

-- ============================================================================
-- 4. DỮ LIỆU MẪU (SEED DATA) ĐỂ TEST NGAY
-- ============================================================================

-- Thêm dữ liệu mẫu vào THONG_BAO (cho người dùng ID = 1 nếu tồn tại)
IF EXISTS (SELECT 1 FROM NGUOI_DUNG WHERE ma_nguoi_dung = 1)
BEGIN
    -- Chỉ chèn nếu chưa có thông báo
    IF NOT EXISTS (SELECT 1 FROM THONG_BAO WHERE ma_nguoi_dung = 1)
    BEGIN
        INSERT INTO THONG_BAO (ma_nguoi_dung, loai_thong_bao, tieu_de, noi_dung, loai_tham_chieu, ma_tham_chieu, da_doc)
        VALUES 
        (1, 'approved', N'Tài liệu đã được phê duyệt', N'Tài liệu "Đề thi giữa kỳ môn Lập trình di động" của bạn đã được kiểm duyệt và công khai.', 'tai_lieu', 1, 0),
        (1, 'new_comment', N'Bình luận mới về tài liệu', N'Bạn Nguyễn Văn A đã để lại bình luận trên tài liệu của bạn: "Tài liệu rất hay và chi tiết, cảm ơn bạn!"', 'tai_lieu', 1, 0),
        (1, 'admin_announcement', N'Chào mừng năm học mới 2026', N'Hệ thống Student Docs chúc các bạn sinh viên một kỳ học mới đạt nhiều kết quả xuất sắc!', 'none', NULL, 1),
        (1, 'reported_hidden', N'Cảnh báo nội dung tài liệu', N'Tài liệu của bạn bị báo cáo vi phạm bản quyền và đang được tạm ẩn để rà soát.', 'tai_lieu', 1, 1);

        PRINT 'Đã thêm dữ liệu mẫu cho THONG_BAO.';
    END

    -- Thêm dữ liệu mẫu cho GOP_Y
    IF NOT EXISTS (SELECT 1 FROM GOP_Y WHERE ma_nguoi_dung = 1)
    BEGIN
        INSERT INTO GOP_Y (ma_nguoi_dung, loai_van_de, tieu_de, mo_ta, trang_thai)
        VALUES 
        (1, N'Báo lỗi (Bug)', N'Lỗi tải file định dạng PDF', N'Khi bấm tải file PDF kích thước lớn trên app thì màn hình bị đơ khoảng 3 giây.', 'processing'),
        (1, N'Góp ý tính năng', N'Thêm tính năng lọc theo năm học', N'Em mong muốn app có thêm bộ lọc theo năm học 2024-2025 để dễ tìm đề thi mới nhất ạ.', 'resolved');

        PRINT 'Đã thêm dữ liệu mẫu cho GOP_Y.';
    END

    -- Thêm dữ liệu mẫu cho NHAT_KY_KIEM_TOAN
    IF NOT EXISTS (SELECT 1 FROM NHAT_KY_KIEM_TOAN WHERE ma_nguoi_thuc_hien = 1)
    BEGIN
        INSERT INTO NHAT_KY_KIEM_TOAN (ma_nguoi_thuc_hien, hanh_dong, loai_thuc_the, ma_thuc_the, chi_tiet, ip_address)
        VALUES 
        (1, 'APPROVE_DOCUMENT', 'tai_lieu', 1, N'Phê duyệt tài liệu ID #1: Đề cương môn Lập trình Mobile', '127.0.0.1'),
        (1, 'SEND_GLOBAL_NOTIFICATION', 'thong_bao', NULL, N'Gửi thông báo hệ thống tới toàn bộ sinh viên: Chào mừng năm học mới', '127.0.0.1'),
        (1, 'RESOLVE_FEEDBACK', 'gop_y', 2, N'Đã giải quyết góp ý ID #2 của sinh viên về tính năng bộ lọc năm học', '127.0.0.1');

        PRINT 'Đã thêm dữ liệu mẫu cho NHAT_KY_KIEM_TOAN.';
    END
END
GO
