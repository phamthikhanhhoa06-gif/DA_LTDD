# Use Case Specification — Luồng 8: Báo cáo vi phạm

## UC8.1 — Sinh viên báo cáo tài liệu / bình luận vi phạm

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC8.1 |
| **Actor chính** | Sinh viên (verified) |
| **Mô tả** | Sinh viên gửi báo cáo cho một tài liệu hoặc bình luận mà họ cho là vi phạm. |
| **Tiền điều kiện** | Đang xem tài liệu hoặc bình luận cần báo cáo. |
| **Hậu điều kiện** | Bản ghi `BAO_CAO_VI_PHAM` mới được tạo với trạng thái `pending`. |

### Luồng chính

1. Sinh viên nhấn **Báo cáo** trên tài liệu hoặc bình luận.
2. App hiển thị form: chọn lý do chính (danh sách dựng sẵn: nội dung sai sự thật, vi phạm bản quyền, ngôn từ phản cảm, spam...), nhập mô tả chi tiết (không bắt buộc).
3. Sinh viên nhấn Gửi báo cáo.
4. App gọi API tạo báo cáo, gửi `loai_doi_tuong` (tài liệu/bình luận), `ma_tai_lieu` hoặc `ma_binh_luan`, `ly_do_chinh`, `mo_ta_chi_tiet`.
5. Backend lưu báo cáo với `trang_thai = pending`.
6. Backend kiểm tra điều kiện tự động ẩn (xem UC8.4).
7. App hiển thị thông báo "Đã gửi báo cáo, cảm ơn bạn".

### Ngoại lệ

- **E1 — Đã báo cáo đối tượng này rồi:** Backend có thể chặn báo cáo trùng lặp từ cùng 1 user trên cùng 1 đối tượng (tùy quyết định nhóm — nên thống nhất rõ trong `API_SPEC.md`).
- **E2 — Không chọn lý do:** App bắt buộc chọn lý do chính trước khi cho gửi.

---

## UC8.2 — Moderator xử lý báo cáo

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC8.2 |
| **Actor chính** | Moderator |
| **Mô tả** | Moderator xem danh sách báo cáo đang chờ, quyết định giữ nguyên / ẩn / xóa nội dung bị báo cáo. |
| **Tiền điều kiện** | Moderator đã đăng nhập khu vực kiểm duyệt. |

### Luồng chính

1. Moderator mở khu vực **Báo cáo vi phạm**, xem danh sách báo cáo `trang_thai = pending`.
2. Chọn 1 báo cáo, xem chi tiết: đối tượng bị báo cáo, lý do, mô tả, người báo cáo.
3. Moderator xem nội dung tài liệu/bình luận liên quan để đánh giá.
4. Moderator chọn hành động: **Giữ nguyên** / **Ẩn** / **Xóa bình luận**.
5. App gọi API cập nhật báo cáo: `trang_thai = resolved`, `ket_qua_xu_ly`, `ma_nguoi_xu_ly`, `ngay_xu_ly`.
6. Nếu hành động là Ẩn/Xóa, backend cập nhật luôn trạng thái của `TAI_LIEU`/`BINH_LUAN` liên quan.
7. Backend ghi `NHAT_KY_KIEM_TOAN`.
8. Backend gửi thông báo trong app cho người bị xử lý (nếu nội dung bị ẩn/xóa) và/hoặc người báo cáo.

### Ngoại lệ

- **E1 — Báo cáo đã được xử lý bởi Moderator khác:** App hiển thị cảnh báo "Báo cáo này đã được xử lý", không cho xử lý lại (tránh xung đột khi 2 Moderator cùng thao tác).

---

## UC8.3 — Admin khóa tài khoản vi phạm

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC8.3 |
| **Actor chính** | Admin |
| **Mô tả** | Sau khi xem xét các báo cáo vi phạm nhiều lần của một người dùng, Admin khóa tài khoản. Đây là quyền **chỉ Admin** mới có (Moderator không có quyền này). |

### Luồng chính

1. Admin mở trang Quản lý người dùng, tìm tài khoản vi phạm (có thể lọc theo số lần bị báo cáo).
2. Admin xem lịch sử vi phạm liên quan (các báo cáo đã `resolved` liên quan đến user này).
3. Admin nhấn **Khóa tài khoản**, xác nhận.
4. Backend cập nhật `NGUOI_DUNG.trang_thai_tai_khoan = locked`.
5. Backend ghi `NHAT_KY_KIEM_TOAN`.
6. Tài khoản bị khóa không thể đăng nhập / sử dụng chức năng hệ thống ở lần đăng nhập tiếp theo (Firebase token vẫn hợp lệ nhưng backend chặn ở middleware theo `trang_thai_tai_khoan`).

---

## UC8.4 — (Use case hệ thống) Tự động ẩn tài liệu khi đủ điều kiện

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC8.4 |
| **Actor chính** | Hệ thống (background logic, không do người dùng chủ động kích hoạt) |
| **Mô tả** | Khi một tài liệu bị báo cáo bởi ≥ 3 người dùng khác nhau, hệ thống tự động chuyển trạng thái tài liệu sang `hidden` để chờ Moderator xem xét, tránh nội dung xấu hiển thị công khai quá lâu. |

### Luồng chính

1. Sau khi UC8.1 tạo một báo cáo mới cho một tài liệu, backend đếm số báo cáo **phân biệt theo người báo cáo** (distinct `ma_nguoi_bao_cao`) đang ở trạng thái liên quan đến tài liệu đó.
2. Nếu số người báo cáo khác nhau ≥ 3:
   - Backend cập nhật `TAI_LIEU.trang_thai = hidden`.
   - Backend ghi `NHAT_KY_KIEM_TOAN` (hành động = "tự động ẩn do đủ báo cáo").
   - Backend gửi thông báo trong app cho Moderator/Admin để ưu tiên xem xét.
3. Tài liệu `hidden` không hiển thị trong kết quả tìm kiếm (Luồng 5) cho tới khi Moderator xử lý lại.

### Ghi chú kỹ thuật

- Điều kiện đếm phải theo **3 người dùng khác nhau**, không phải 3 báo cáo từ cùng 1 người — cần `COUNT(DISTINCT ma_nguoi_bao_cao)`.
- Nên implement logic này trong cùng transaction với bước tạo báo cáo (UC8.1 bước 6) để tránh race condition.
