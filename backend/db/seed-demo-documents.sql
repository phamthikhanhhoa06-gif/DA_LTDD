USE StudentDocs;
GO

-- 1. Đảm bảo bảng LOAI_TAI_LIEU có ít nhất 1 bản ghi
IF NOT EXISTS (SELECT 1 FROM LOAI_TAI_LIEU)
BEGIN
    INSERT INTO LOAI_TAI_LIEU (ten_loai) 
    VALUES (N'Tài liệu chung');
END
GO

-- 2. Đảm bảo bảng MON_HOC có ít nhất 1 bản ghi
IF NOT EXISTS (SELECT 1 FROM MON_HOC)
BEGIN
    INSERT INTO MON_HOC (ten_mon_hoc, ma_code) 
    VALUES (N'Môn học mẫu', 'MH01');
END
GO

-- 3. Xóa dữ liệu DEMO cũ nếu có
DELETE FROM TAI_LIEU WHERE ma_kiem_tra LIKE 'DEMO-%';
GO

-- 4. Chèn 3 tài liệu DEMO chuẩn
INSERT INTO TAI_LIEU (
    ma_nguoi_dang, 
    ma_mon_hoc, 
    ma_loai_tai_lieu, 
    tieu_de, 
    mo_ta, 
    nam_hoc, 
    ten_giang_vien, 
    link_file, 
    dinh_dang_file, 
    dung_luong, 
    ma_kiem_tra, 
    trang_thai, 
    luot_tai, 
    diem_danh_gia_tb, 
    so_luot_danh_gia
)
SELECT 
    ISNULL(usr.ma_nguoi_dung, 1), 
    mh.ma_mon_hoc, 
    ltl.ma_loai, 
    v.tieu_de, 
    v.mo_ta, 
    '2023-2024', 
    N'Demo', 
    '/uploads/demo.pdf', 
    'pdf', 
    1048576, 
    v.ma, 
    'approved', 
    v.tai, 
    v.diem, 
    v.sl
FROM (VALUES
  (N'Tổng hợp đề thi & lời giải Cơ sở dữ liệu', N'Đề thi các năm kèm lời giải chi tiết', 'DEMO-1', 120, 4.9, 12),
  (N'Đề cương ôn tập Cấu trúc dữ liệu và giải thuật', N'Tóm tắt kiến thức trọng tâm', 'DEMO-2', 85, 4.5, 6),
  (N'Slide bài giảng Cơ sở dữ liệu', N'Slide chương 1-5', 'DEMO-3', 40, 4.0, 3)
) v(tieu_de, mo_ta, ma, tai, diem, sl)
LEFT JOIN (SELECT TOP 1 ma_nguoi_dung FROM NGUOI_DUNG ORDER BY ma_nguoi_dung) usr ON 1=1
LEFT JOIN (SELECT TOP 1 ma_mon_hoc FROM MON_HOC ORDER BY ma_mon_hoc) mh ON 1=1
CROSS JOIN (SELECT TOP 1 ma_loai FROM LOAI_TAI_LIEU ORDER BY ma_loai) ltl;
GO
SELECT 
    ma_tai_lieu, 
    tieu_de, 
    ma_kiem_tra, 
    trang_thai, 
    luot_tai, 
    diem_danh_gia_tb
FROM TAI_LIEU 
WHERE ma_kiem_tra LIKE 'DEMO-%';