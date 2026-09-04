# Use Case Specification — Luồng 5: Tìm kiếm và lọc tài liệu

## UC5.1 — Tìm kiếm và lọc tài liệu

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC5.1 |
| **Tên** | Tìm kiếm và lọc tài liệu |
| **Actor chính** | Sinh viên (verified hoặc chưa verified — đều xem được kết quả tìm kiếm, chỉ khác quyền tải) |
| **Actor phụ** | Hệ thống (Search API) |
| **Mô tả** | Sinh viên nhập từ khóa và/hoặc chọn bộ lọc để tìm tài liệu phù hợp trong hệ thống. |
| **Tiền điều kiện** | Người dùng đã mở màn hình Trang chủ / Tìm kiếm. |
| **Hậu điều kiện** | Hệ thống hiển thị danh sách tài liệu khớp điều kiện tìm kiếm, có phân trang. |

### Luồng chính (Basic Flow)

1. Sinh viên mở màn hình Tìm kiếm.
2. Sinh viên nhập từ khóa vào ô tìm kiếm (tên tài liệu, mô tả, tên giảng viên...).
3. Sinh viên chọn (không bắt buộc) các bộ lọc:
   - Trường học
   - Môn học
   - Loại tài liệu
   - Năm học
4. Sinh viên chọn cách sắp xếp: **Mới nhất** / **Tải nhiều nhất** / **Đánh giá cao nhất**.
5. App gọi API tìm kiếm, gửi kèm từ khóa + filter + sort + số trang.
6. Backend truy vấn CSDL (full-text search trên `TAI_LIEU`, join `MON_HOC`, `LOAI_TAI_LIEU`), chỉ trả về tài liệu có `trang_thai = approved` và `da_xoa = false`.
7. Backend trả kết quả dạng phân trang (ví dụ 20 tài liệu/trang) kèm tổng số kết quả.
8. App hiển thị danh sách: tiêu đề, môn học, loại tài liệu, lượt tải, điểm đánh giá trung bình.
9. App lưu từ khóa vừa tìm vào SQLite local (bảng lịch sử tìm kiếm).

### Luồng phụ (Alternative Flow)

- **A1 — Tìm kiếm gần đây:** Khi sinh viên chạm vào ô tìm kiếm (chưa nhập gì), app hiển thị danh sách từ khóa đã tìm gần đây (lấy từ SQLite local), cho phép chạm để tìm lại nhanh hoặc xóa từng mục/xóa tất cả.
- **A2 — Cuộn thêm trang (load more / infinite scroll):** Khi sinh viên cuộn đến cuối danh sách, app tự động gọi API lấy trang kết quả tiếp theo.
- **A3 — Đổi bộ lọc/sắp xếp sau khi đã có kết quả:** App gọi lại API với tham số mới, reset về trang 1.

### Ngoại lệ (Exception Flow)

- **E1 — Không có kết quả phù hợp:** Hệ thống hiển thị thông báo "Không tìm thấy tài liệu phù hợp" kèm gợi ý nới lỏng bộ lọc.
- **E2 — Mất kết nối mạng:** App hiển thị thông báo lỗi kết nối, cho phép nhấn "Thử lại". Nếu có lịch sử tìm kiếm local, vẫn hiển thị được gợi ý từ SQLite.
- **E3 — Từ khóa rỗng và không chọn bộ lọc nào:** Mặc định trả về danh sách tài liệu mới nhất (sort mặc định = mới nhất).

### Ghi chú kỹ thuật

- Bảng SQLite local đề xuất: `lich_su_tim_kiem (id, tu_khoa, thoi_gian)`.
- Cân nhắc debounce ô nhập từ khóa (300–500ms) để tránh gọi API liên tục khi gõ.
- API cần hỗ trợ query params: `q`, `truong_id`, `mon_hoc_id`, `loai_tai_lieu_id`, `nam_hoc`, `sort`, `page`, `page_size`.
