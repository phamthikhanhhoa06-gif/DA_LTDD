# Use Case Specification — Luồng 7: Bình luận và đánh giá

## UC7.1 — Viết bình luận

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC7.1 |
| **Tên** | Viết bình luận trên tài liệu |
| **Actor chính** | Sinh viên (verified) |
| **Mô tả** | Sinh viên để lại bình luận cho một tài liệu cụ thể. |
| **Tiền điều kiện** | Sinh viên đã đăng nhập, đang xem chi tiết tài liệu, tài khoản `verified`. |
| **Hậu điều kiện** | Bình luận mới được lưu và hiển thị dưới tài liệu. |

### Luồng chính

1. Sinh viên mở màn hình Chi tiết tài liệu, cuộn tới khu vực bình luận.
2. Sinh viên nhập nội dung bình luận, nhấn **Gửi**.
3. App gọi API tạo bình luận (`ma_tai_lieu`, `ma_nguoi_dung`, `noi_dung`).
4. Backend lọc từ cấm (blacklist từ ngữ không phù hợp) trong nội dung.
5. Backend kiểm tra chống spam (ví dụ: giới hạn số bình luận/phút của 1 user).
6. Backend lưu bình luận, trả về bản ghi mới.
7. App hiển thị bình luận mới ngay trong danh sách (không cần load lại toàn trang).

### Ngoại lệ

- **E1 — Nội dung chứa từ cấm:** Backend từ chối, trả lỗi để app hiển thị "Nội dung vi phạm quy định, vui lòng chỉnh sửa".
- **E2 — Gửi quá nhanh liên tục (spam):** Backend từ chối và trả lỗi "Bạn đang thao tác quá nhanh, vui lòng thử lại sau".
- **E3 — Tài khoản chưa `verified`:** Không hiển thị/không cho phép ô nhập bình luận, hoặc backend từ chối API.

---

## UC7.2 — Trả lời bình luận

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC7.2 |
| **Actor chính** | Sinh viên (verified) |
| **Mô tả** | Sinh viên trả lời một bình luận đã có (bình luận con, tham chiếu `ma_binh_luan_goc`). |

### Luồng chính

1. Sinh viên nhấn **Trả lời** dưới một bình luận.
2. Nhập nội dung, nhấn Gửi.
3. App gọi API tạo bình luận mới với `ma_binh_luan_goc` = id bình luận cha.
4. Backend áp dụng cùng bước lọc từ cấm/chống spam như UC7.1.
5. App hiển thị bình luận trả lời thụt lề dưới bình luận gốc.

*Ngoại lệ: tương tự UC7.1 (E1, E2, E3).*

---

## UC7.3 — Xóa bình luận của mình

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC7.3 |
| **Actor chính** | Sinh viên (chủ bình luận) |
| **Mô tả** | Sinh viên xóa bình luận do chính mình viết. |

### Luồng chính

1. Sinh viên nhấn giữ / vuốt / nhấn menu "..." trên bình luận của mình.
2. Chọn **Xóa**, xác nhận trong hộp thoại.
3. App gọi API xóa bình luận (soft delete: set `da_xoa = true`).
4. Backend kiểm tra `ma_nguoi_dung` của bình luận có khớp người gửi request không.
5. App ẩn/loại bỏ bình luận khỏi danh sách hiển thị.

### Ngoại lệ

- **E1 — Không phải chủ bình luận:** Backend từ chối (403 Forbidden), app không hiển thị nút Xóa cho bình luận của người khác.

---

## UC7.4 — Đánh giá tài liệu (1–5 sao)

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC7.4 |
| **Actor chính** | Sinh viên (verified) |
| **Mô tả** | Sinh viên chấm điểm 1–5 sao cho tài liệu, có thể kèm nhận xét ngắn. |
| **Tiền điều kiện** | Tài liệu ở trạng thái `approved`; sinh viên không phải người đăng tài liệu này. |
| **Hậu điều kiện** | Điểm đánh giá trung bình (`diem_danh_gia_tb`) và số lượt đánh giá (`so_luot_danh_gia`) của tài liệu được cập nhật. |

### Luồng chính

1. Sinh viên chọn số sao (1–5) trên màn hình Chi tiết tài liệu, có thể nhập thêm nhận xét.
2. App gọi API tạo/ cập nhật đánh giá.
3. Backend kiểm tra: user đã từng đánh giá tài liệu này chưa.
   - Nếu chưa: tạo bản ghi `DANH_GIA` mới.
   - Nếu rồi: cập nhật bản ghi cũ (mỗi user chỉ 1 đánh giá/tài liệu).
4. Backend tính lại `diem_danh_gia_tb` và `so_luot_danh_gia`, lưu vào bảng `TAI_LIEU`.
5. App hiển thị điểm trung bình mới.

### Ngoại lệ

- **E1 — Tự đánh giá tài liệu của mình:** Backend từ chối, app ẩn/khóa chức năng đánh giá nếu `ma_nguoi_dang == ma_nguoi_dung` hiện tại.
- **E2 — Tài liệu chưa `approved`:** Không hiển thị chức năng đánh giá.
