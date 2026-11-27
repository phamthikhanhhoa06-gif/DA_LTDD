
USE StudentDocs;
GO

-- ============================================================
-- 1. MON_HOC, LOAI_TAI_LIEU (danh mục dùng cho tìm kiếm & lọc)
-- ============================================================
CREATE TABLE MON_HOC (
    ma_mon_hoc INT IDENTITY(1,1) PRIMARY KEY,
    ma_truong INT NOT NULL,
    ma_code_mon VARCHAR(50) NULL,
    ten_mon NVARCHAR(255) NOT NULL,
    ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_MONHOC_TRUONG
        FOREIGN KEY (ma_truong) REFERENCES TRUONG_HOC(ma_truong)
);
GO

CREATE TABLE LOAI_TAI_LIEU (
    ma_loai INT IDENTITY(1,1) PRIMARY KEY,
    ten_loai NVARCHAR(100) NOT NULL,
    mo_ta NVARCHAR(500) NULL,
    dang_su_dung BIT NOT NULL DEFAULT 1,
    ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- ============================================================
-- 2. TAI_LIEU 
-- ============================================================

CREATE TABLE TAI_LIEU (
    ma_tai_lieu INT IDENTITY(1,1) PRIMARY KEY,
    ma_nguoi_dang INT NOT NULL,
    ma_mon_hoc INT NULL,
    ma_loai_tai_lieu INT NULL,
    tieu_de NVARCHAR(500) NOT NULL,
    mo_ta NVARCHAR(MAX) NULL,
    nam_hoc VARCHAR(20) NULL,
    ten_giang_vien NVARCHAR(255) NULL,
    link_file NVARCHAR(1000) NULL,
    dinh_dang_file VARCHAR(20) NULL,
    dung_luong BIGINT NULL,
    ma_kiem_tra VARCHAR(128) NULL UNIQUE,
    dang_an_danh BIT NOT NULL DEFAULT 0,
    trang_thai VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending|approved|rejected|hidden
    luot_xem INT NOT NULL DEFAULT 0,
    luot_tai INT NOT NULL DEFAULT 0,
    diem_danh_gia_tb FLOAT NOT NULL DEFAULT 0,
    so_luot_danh_gia INT NOT NULL DEFAULT 0,
    da_xoa BIT NOT NULL DEFAULT 0,
    ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    ngay_cap_nhat DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_TAILIEU_NGUOIDANG FOREIGN KEY (ma_nguoi_dang) REFERENCES NGUOI_DUNG(ma_nguoi_dung),
    CONSTRAINT FK_TAILIEU_MONHOC FOREIGN KEY (ma_mon_hoc) REFERENCES MON_HOC(ma_mon_hoc),
    CONSTRAINT FK_TAILIEU_LOAI FOREIGN KEY (ma_loai_tai_lieu) REFERENCES LOAI_TAI_LIEU(ma_loai),
    CONSTRAINT CK_TAILIEU_DUNGLUONG CHECK (dung_luong IS NULL OR dung_luong <= 52428800),
    CONSTRAINT CK_TAILIEU_TRANGTHAI CHECK (trang_thai IN ('pending','approved','rejected','hidden'))
);
GO

-- ============================================================
-- 2.1. KIEM_DUYET
-- Lưu lịch sử Moderator/Admin duyệt hoặc từ chối tài liệu
-- ============================================================

CREATE TABLE KIEM_DUYET (
    ma_kiem_duyet INT IDENTITY(1,1) PRIMARY KEY,

    ma_tai_lieu INT NOT NULL,
    ma_nguoi_duyet INT NOT NULL,

    hanh_dong VARCHAR(20) NOT NULL,
    ly_do NVARCHAR(MAX) NULL,

    ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_KIEMDUYET_TAILIEU
        FOREIGN KEY (ma_tai_lieu)
        REFERENCES TAI_LIEU(ma_tai_lieu),

    CONSTRAINT FK_KIEMDUYET_NGUOIDUYET
        FOREIGN KEY (ma_nguoi_duyet)
        REFERENCES NGUOI_DUNG(ma_nguoi_dung),

    CONSTRAINT CK_KIEMDUYET_HANHDONG
        CHECK (
            hanh_dong IN (
                'approved',
                'rejected'
            )
        )
);
GO
--============================================
-- LICH_SU_TAI
--============================================
CREATE TABLE LICH_SU_TAI (
    ma_tai_xuong INT IDENTITY(1,1) PRIMARY KEY,

    ma_nguoi_dung INT NOT NULL,

    ma_tai_lieu INT NOT NULL,

    ngay_tai DATETIME2 NOT NULL
        DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_LICHSUTAI_NGUOIDUNG
        FOREIGN KEY (ma_nguoi_dung)
        REFERENCES NGUOI_DUNG(ma_nguoi_dung),

    CONSTRAINT FK_LICHSUTAI_TAILIEU
        FOREIGN KEY (ma_tai_lieu)
        REFERENCES TAI_LIEU(ma_tai_lieu)
);

-- ============================================================
-- 3. BINH_LUAN
-- ============================================================
CREATE TABLE BINH_LUAN (
    ma_binh_luan INT IDENTITY(1,1) PRIMARY KEY,
    ma_tai_lieu INT NOT NULL,
    ma_nguoi_dung INT NOT NULL,
    ma_binh_luan_goc INT NULL,
    noi_dung NVARCHAR(2000) NOT NULL,
    da_xoa BIT NOT NULL DEFAULT 0,
    ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_BINHLUAN_TAILIEU FOREIGN KEY (ma_tai_lieu) REFERENCES TAI_LIEU(ma_tai_lieu),
    CONSTRAINT FK_BINHLUAN_NGUOIDUNG FOREIGN KEY (ma_nguoi_dung) REFERENCES NGUOI_DUNG(ma_nguoi_dung),
    CONSTRAINT FK_BINHLUAN_GOC FOREIGN KEY (ma_binh_luan_goc) REFERENCES BINH_LUAN(ma_binh_luan)
);
GO

CREATE INDEX IX_BINHLUAN_TAILIEU ON BINH_LUAN(ma_tai_lieu);
GO

-- ============================================================
-- 4. DANH_GIA (mỗi user chỉ đánh giá 1 lần / 1 tài liệu)
-- ============================================================
CREATE TABLE DANH_GIA (
    ma_danh_gia INT IDENTITY(1,1) PRIMARY KEY,
    ma_tai_lieu INT NOT NULL,
    ma_nguoi_dung INT NOT NULL,
    so_sao INT NOT NULL,
    nhan_xet NVARCHAR(1000) NULL,
    ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_DANHGIA_TAILIEU FOREIGN KEY (ma_tai_lieu) REFERENCES TAI_LIEU(ma_tai_lieu),
    CONSTRAINT FK_DANHGIA_NGUOIDUNG FOREIGN KEY (ma_nguoi_dung) REFERENCES NGUOI_DUNG(ma_nguoi_dung),
    CONSTRAINT CK_DANHGIA_SOSAO CHECK (so_sao BETWEEN 1 AND 5),
    CONSTRAINT UQ_DANHGIA_1LAN UNIQUE (ma_nguoi_dung, ma_tai_lieu)
);
GO

-- ============================================================
-- 5. BAO_CAO_VI_PHAM
--    Chặn báo cáo trùng: 1 người chỉ báo cáo 1 lần / 1 đối tượng.
--    SQL Server không cho UNIQUE index trên cột có NULL linh hoạt như Postgres,
--    nên dùng 2 unique filtered index riêng cho tai_lieu và binh_luan.
-- ============================================================
CREATE TABLE BAO_CAO_VI_PHAM (
    ma_bao_cao INT IDENTITY(1,1) PRIMARY KEY,
    ma_nguoi_bao_cao INT NOT NULL,
    loai_doi_tuong VARCHAR(20) NOT NULL, -- 'tai_lieu' | 'binh_luan'
    ma_tai_lieu INT NULL,
    ma_binh_luan INT NULL,
    ly_do_chinh NVARCHAR(255) NOT NULL,
    mo_ta_chi_tiet NVARCHAR(2000) NULL,
    trang_thai VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending|resolved
    ket_qua_xu_ly NVARCHAR(255) NULL,
    ma_nguoi_xu_ly INT NULL,
    ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    ngay_xu_ly DATETIME2 NULL,

    CONSTRAINT FK_BAOCAO_NGUOIBAOCAO FOREIGN KEY (ma_nguoi_bao_cao) REFERENCES NGUOI_DUNG(ma_nguoi_dung),
    CONSTRAINT FK_BAOCAO_NGUOIXULY FOREIGN KEY (ma_nguoi_xu_ly) REFERENCES NGUOI_DUNG(ma_nguoi_dung),
    CONSTRAINT FK_BAOCAO_TAILIEU FOREIGN KEY (ma_tai_lieu) REFERENCES TAI_LIEU(ma_tai_lieu),
    CONSTRAINT FK_BAOCAO_BINHLUAN FOREIGN KEY (ma_binh_luan) REFERENCES BINH_LUAN(ma_binh_luan),
    CONSTRAINT CK_BAOCAO_LOAI CHECK (loai_doi_tuong IN ('tai_lieu','binh_luan')),
    CONSTRAINT CK_BAOCAO_1TRONG2 CHECK (
        (ma_tai_lieu IS NOT NULL AND ma_binh_luan IS NULL) OR
        (ma_tai_lieu IS NULL AND ma_binh_luan IS NOT NULL)
    )
);
GO
--=====================================
 --THONG_BAO CHO D KIEM DUYET
--======================================
CREATE TABLE THONG_BAO (
    ma_thong_bao INT IDENTITY(1,1) PRIMARY KEY,
    ma_nguoi_dung INT NOT NULL,
    loai_thong_bao VARCHAR(50) NOT NULL,
    tieu_de NVARCHAR(255) NOT NULL,
    noi_dung NVARCHAR(MAX) NULL,
    loai_tham_chieu VARCHAR(50) NULL,
    ma_tham_chieu INT NULL,
    da_doc BIT NOT NULL DEFAULT 0,
    ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_THONGBAO_NGUOIDUNG
        FOREIGN KEY (ma_nguoi_dung)
        REFERENCES NGUOI_DUNG(ma_nguoi_dung)
);

GO

--=====================================
 --NHAT_KY_KIEM_TOAN CHO D KIEM DUYET
--======================================
CREATE TABLE NHAT_KY_KIEM_TOAN (
    ma_nhat_ky INT IDENTITY(1,1) PRIMARY KEY,
    ma_nguoi_thuc_hien INT NOT NULL,
    hanh_dong VARCHAR(50) NOT NULL,
    loai_thuc_the VARCHAR(50) NOT NULL,
    ma_thuc_the INT NULL,
    chi_tiet NVARCHAR(MAX) NULL,
    ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_NHATKY_NGUOITHUCHIEN
        FOREIGN KEY (ma_nguoi_thuc_hien)
        REFERENCES NGUOI_DUNG(ma_nguoi_dung)
);
GO

-- Chặn 1 người báo cáo trùng 1 tài liệu
CREATE UNIQUE INDEX UQ_BAOCAO_NGUOI_TAILIEU
    ON BAO_CAO_VI_PHAM(ma_nguoi_bao_cao, ma_tai_lieu)
    WHERE ma_tai_lieu IS NOT NULL;
GO

-- Chặn 1 người báo cáo trùng 1 bình luận
CREATE UNIQUE INDEX UQ_BAOCAO_NGUOI_BINHLUAN
    ON BAO_CAO_VI_PHAM(ma_nguoi_bao_cao, ma_binh_luan)
    WHERE ma_binh_luan IS NOT NULL;
GO

DECLARE @sql NVARCHAR(MAX);
DECLARE cur CURSOR FOR
SELECT 
    'ALTER TABLE ' + QUOTENAME(OBJECT_SCHEMA_NAME(fk.parent_object_id)) + '.' + QUOTENAME(OBJECT_NAME(fk.parent_object_id)) +
    ' DROP CONSTRAINT ' + QUOTENAME(fk.name) + '; ' +
    'ALTER TABLE ' + QUOTENAME(OBJECT_SCHEMA_NAME(fk.parent_object_id)) + '.' + QUOTENAME(OBJECT_NAME(fk.parent_object_id)) +
    ' ADD CONSTRAINT ' + QUOTENAME(fk.name) +
    ' FOREIGN KEY (' + QUOTENAME(COL_NAME(fkc.parent_object_id, fkc.parent_column_id)) + ')' +
    ' REFERENCES ' + QUOTENAME(OBJECT_SCHEMA_NAME(fk.referenced_object_id)) + '.' + QUOTENAME(OBJECT_NAME(fk.referenced_object_id)) +
    ' (' + QUOTENAME(COL_NAME(fkc.referenced_object_id, fkc.referenced_column_id)) + ')' +
    ' ON DELETE CASCADE;'
FROM sys.foreign_keys fk
INNER JOIN sys.foreign_key_columns fkc 
    ON fk.object_id = fkc.constraint_object_id
WHERE OBJECT_NAME(fk.referenced_object_id) IN ('TAI_LIEU', 'NGUOI_DUNG')
  AND fk.delete_referential_action_desc = 'NO_ACTION';

OPEN cur;
FETCH NEXT FROM cur INTO @sql;
WHILE @@FETCH_STATUS = 0
BEGIN
    BEGIN TRY
        EXEC sp_executesql @sql;
        PRINT N'Thành công: ' + @sql;
    END TRY
    BEGIN CATCH
        PRINT N'Bỏ qua (do multiple cascade paths): ' + @sql;
    END CATCH
    FETCH NEXT FROM cur INTO @sql;
END
CLOSE cur;
DEALLOCATE cur;



