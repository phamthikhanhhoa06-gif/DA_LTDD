-- Dữ liệu DEMO để thử tìm kiếm / bình luận / báo cáo (xóa: DELETE FROM TAI_LIEU WHERE ma_kiem_tra LIKE 'DEMO-%')
USE StudentDocs;
GO
IF NOT EXISTS (SELECT 1 FROM TAI_LIEU WHERE ma_kiem_tra LIKE 'DEMO-%')
INSERT INTO TAI_LIEU (ma_nguoi_dang, ma_mon_hoc, ma_loai_tai_lieu, tieu_de, mo_ta, nam_hoc, ten_giang_vien,
                      link_file, dinh_dang_file, dung_luong, ma_kiem_tra, trang_thai, luot_tai, diem_danh_gia_tb, so_luot_danh_gia)
SELECT 2, mh.ma_mon_hoc, 4, v.tieu_de, v.mo_ta, '2023-2024', N'Demo', '/uploads/demo.pdf', 'pdf', 1048576, v.ma, 'approved', v.tai, v.diem, v.sl
FROM (VALUES
  (N'Tổng hợp đề thi & lời giải Cơ sở dữ liệu', N'Đề thi các năm kèm lời giải chi tiết', 'DEMO-1', 120, 4.9, 12),
  (N'Đề cương ôn tập Cấu trúc dữ liệu và giải thuật', N'Tóm tắt kiến thức trọng tâm', 'DEMO-2', 85, 4.5, 6),
  (N'Slide bài giảng Cơ sở dữ liệu', N'Slide chương 1-5', 'DEMO-3', 40, 4.0, 3)
) v(tieu_de, mo_ta, ma, tai, diem, sl)
CROSS APPLY (SELECT TOP 1 ma_mon_hoc FROM MON_HOC ORDER BY ma_mon_hoc) mh;
GO
