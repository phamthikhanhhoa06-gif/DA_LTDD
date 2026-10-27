CREATE DATABASE StudentDocs;
GO
USE StudentDocs;
GO
CREATE TABLE TRUONG_HOC (
    ma_truong INT IDENTITY(1,1) PRIMARY KEY,
    ten_truong NVARCHAR(255) NOT NULL,
    ma_code VARCHAR(50) NOT NULL UNIQUE,
    mien_email_edu VARCHAR(255) NOT NULL UNIQUE,
    ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE KHOA (
    ma_khoa INT IDENTITY(1,1) PRIMARY KEY,
    ma_truong INT NOT NULL,
    ten_khoa NVARCHAR(255) NOT NULL,
    ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_KHOA_TRUONG
        FOREIGN KEY (ma_truong) REFERENCES TRUONG_HOC(ma_truong),

    CONSTRAINT UQ_KHOA_TRUONG_TEN
        UNIQUE (ma_truong, ten_khoa)
);

CREATE TABLE NGUOI_DUNG (
    ma_nguoi_dung INT IDENTITY(1,1) PRIMARY KEY,

    uid_firebase VARCHAR(128) NOT NULL UNIQUE,
    email VARCHAR(320) NOT NULL UNIQUE,

    ho_ten NVARCHAR(255) NULL,
    link_anh_dai_dien NVARCHAR(1000) NULL,

    vai_tro VARCHAR(20) NOT NULL DEFAULT 'student',
    trang_thai_tai_khoan VARCHAR(20) NOT NULL DEFAULT 'active',
    trang_thai_xac_thuc VARCHAR(20) NOT NULL DEFAULT 'unverified',

    ma_truong INT NULL,
    ma_khoa INT NULL,
    nam_hoc VARCHAR(20) NULL,

    mac_dinh_an_danh BIT NOT NULL DEFAULT 0,

    ngay_xac_thuc_email DATETIME2 NULL,
    ngay_tao DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    ngay_cap_nhat DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_ND_TRUONG
        FOREIGN KEY (ma_truong) REFERENCES TRUONG_HOC(ma_truong),

    CONSTRAINT FK_ND_KHOA
        FOREIGN KEY (ma_khoa) REFERENCES KHOA(ma_khoa),

    CONSTRAINT CK_ND_ROLE
        CHECK (vai_tro IN ('student', 'moderator', 'admin')),

    CONSTRAINT CK_ND_STATUS
        CHECK (trang_thai_tai_khoan IN ('active', 'locked')),

    CONSTRAINT CK_ND_VERIFY
        CHECK (trang_thai_xac_thuc IN ('unverified', 'verified'))
);

CREATE INDEX IX_ND_EMAIL ON NGUOI_DUNG(email);
CREATE INDEX IX_ND_UID ON NGUOI_DUNG(uid_firebase);

-- Seed dữ liệu demo
INSERT INTO TRUONG_HOC (ten_truong, ma_code, mien_email_edu)
VALUES (N'Trường Đại học Công Thương TP.HCM', 'HUIT', 'huit.edu.vn');

DECLARE @ma_truong_huit INT = SCOPE_IDENTITY();

INSERT INTO KHOA (ma_truong, ten_khoa)
VALUES
(@ma_truong_huit, N'Công nghệ thông tin'),
(@ma_truong_huit, N'Kỹ thuật phần mềm'),
(@ma_truong_huit, N'Hệ thống thông tin');
INSERT INTO NGUOI_DUNG (
    uid_firebase,
    email,
    ho_ten,
    vai_tro,
    trang_thai_tai_khoan,
    trang_thai_xac_thuc,
    ma_truong,
    ngay_xac_thuc_email,
    ngay_tao,
    ngay_cap_nhat
)
VALUES (
    '3FgFaReAUec0DOBzmOnBorThoSc2',
    'admin@huit.edu.vn',
    N'Quản trị viên',
    'admin',
    'active',
    'verified',
    1,
    SYSUTCDATETIME(),
    SYSUTCDATETIME(),
    SYSUTCDATETIME()
);
ALTER TABLE TRUONG_HOC
ADD CONSTRAINT UQ_TRUONG_HOC_TEN UNIQUE (ten_truong);