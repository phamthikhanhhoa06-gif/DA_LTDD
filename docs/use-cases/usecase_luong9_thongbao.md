# Use Case Specification — Luồng 9: Thông báo trong ứng dụng

## UC9.1 — Xem danh sách thông báo và số lượng chưa đọc (Badge)

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC9.1 |
| **Tên** | Xem danh sách thông báo và số lượng chưa đọc |
| **Actor chính** | Sinh viên / Người dùng (đã đăng nhập) |
| **Actor phụ** | Hệ thống (Notification API) |
| **Mô tả** | Người dùng xem danh sách thông báo cá nhân trên ứng dụng mobile, xem số lượng thông báo chưa đọc hiển thị ở biểu tượng chuông (badge), và đánh dấu thông báo đã đọc. |
| **Tiền điều kiện** | Người dùng đã đăng nhập thành công vào ứng dụng mobile. |
| **Hậu điều kiện** | Danh sách thông báo được hiển thị, số đếm badge được cập nhật tương ứng. |

### Luồng chính

1. Người dùng thấy biểu tượng quả chuông trên thanh điều hướng có huy hiệu đỏ (badge) hiển thị số thông báo chưa đọc.
2. Người dùng nhấn vào biểu tượng thông báo để mở màn hình **Thông báo**.
3. App gửi request gọi API `GET /api/notifications` kèm token xác thực.
4. Backend truy vấn bảng `THONG_BAO` theo `ma_nguoi_dung`, sắp xếp giảm dần theo thời gian tạo (`ngay_tao DESC`), trả về danh sách kèm tổng số thông báo chưa đọc.
5. App hiển thị danh sách thông báo: tiêu đề, tóm tắt nội dung, thời gian nhận (dạng "5 phút trước", "hôm qua"), trạng thái đã đọc/chưa đọc (phân biệt bằng màu nền hoặc chấm tròn xanh).
6. Người dùng nhấn nút **"Đánh dấu tất cả đã đọc"** (nếu muốn).
7. App gọi API `PATCH /api/notifications/read-all`, backend cập nhật toàn bộ thông báo của user thành `da_doc = true`.
8. App xóa số badge đỏ trên biểu tượng quả chuông.

### Luồng phụ

- **A1 — Vuốt để làm mới (Pull to refresh):** Người dùng vuốt danh sách xuống để cập nhật thêm các thông báo mới nhất từ server.
- **A2 — Tải thêm trang cũ (Load more):** Khi cuộn xuống cuối màn hình, app tự động gọi API lấy trang thông báo tiếp theo (phân trang 15–20 mục/trang).

### Ngoại lệ

- **E1 — Không có thông báo nào:** App hiển thị hình minh họa trống kèm thông báo "Bạn chưa có thông báo nào".
- **E2 — Mất kết nối mạng:** App thông báo lỗi kết nối và cung cấp nút "Thử lại".

---

## UC9.2 — Điều hướng từ thông báo (Deep-link / Navigation)

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC9.2 |
| **Tên** | Điều hướng chi tiết từ thông báo |
| **Actor chính** | Sinh viên / Người dùng |
| **Mô tả** | Khi người dùng nhấn vào một thông báo cụ thể, hệ thống đánh dấu thông báo đó là đã đọc và tự động mở đúng màn hình chi tiết liên quan (tài liệu, báo cáo, thông báo hệ thống). |
| **Tiền điều kiện** | Người dùng đang ở màn hình danh sách thông báo. |
| **Hậu điều kiện** | Thông báo được đánh dấu đã đọc, người dùng xem được màn hình nội dung chi tiết. |

### Luồng chính

1. Người dùng chạm vào một dòng thông báo trong danh sách.
2. Nếu thông báo chưa đọc, app gọi API `PATCH /api/notifications/:id/read` để cập nhật `da_doc = true` và giảm số badge trên app.
3. App kiểm tra `loai_doi_tuong` và `ma_doi_tuong_lien_ket`:
   - **Tài liệu (`document`):** Điều hướng tới màn hình Chi tiết tài liệu (Luồng 6).
   - **Báo cáo vi phạm (`report`):** Mở màn hình hoặc hộp thoại hiển thị kết quả xử lý báo cáo (Luồng 8).
   - **Hệ thống (`system`):** Mở trang chi tiết nội dung thông báo hệ thống.
4. Người dùng xem nội dung chi tiết tương ứng.

### Ngoại lệ

- **E1 — Đối tượng liên kết không còn tồn tại:** Tài liệu liên kết đã bị xóa hoặc ẩn khỏi hệ thống -> App hiển thị thông báo "Nội dung liên kết không tồn tại hoặc đã bị xóa" và giữ người dùng ở lại trang thông báo.

---

## UC9.3 — Admin gửi thông báo toàn hệ thống (Broadcast)

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC9.3 |
| **Tên** | Admin gửi thông báo toàn hệ thống |
| **Actor chính** | Admin (trên Web Admin) |
| **Mô tả** | Quản trị viên soạn và phát thông báo chung (thông báo bảo trì, cập nhật quy chế, sự kiện...) đến toàn bộ người dùng hoặc người dùng theo từng trường. |
| **Tiền điều kiện** | Admin đã đăng nhập vào trang Web Admin. |
| **Hậu điều kiện** | Bản ghi thông báo được tạo và sẵn sàng hiển thị trên app của người dùng. |

### Luồng chính

1. Admin mở mục **Quản lý thông báo** trên Web Admin.
2. Admin nhấn nút **Tạo thông báo mới**.
3. Admin nhập thông tin:
   - Tiêu đề thông báo
   - Nội dung chi tiết
   - Đối tượng nhận: "Tất cả người dùng" hoặc "Theo trường học cụ thể"
4. Admin nhấn nút **Gửi thông báo** và xác nhận qua popup.
5. Web Admin gọi API `POST /api/admin/notifications/broadcast`.
6. Backend tạo các bản ghi thông báo trong CSDL cho các tài khoản đích với loại `system_broadcast`.
7. Backend ghi lại hành động vào `NHAT_KY_KIEM_TOAN`.
8. Web Admin hiển thị thông báo "Gửi thông báo thành công".

### Ngoại lệ

- **E1 — Chưa nhập đủ thông tin:** Admin để trống tiêu đề hoặc nội dung -> Hệ thống hiển thị cảnh báo yêu cầu điền đầy đủ.
- **E2 — Không có quyền Admin:** Backend kiểm tra middleware và từ chối nếu không phải vai trò admin (403 Forbidden).

---

## UC9.4 — (Use case hệ thống) Tự động kích hoạt tạo thông báo theo sự kiện

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC9.4 |
| **Actor chính** | Hệ thống (Backend background event) |
| **Mô tả** | Hệ thống tự động tạo bản ghi thông báo khi các sự kiện quan trọng ở các luồng khác phát sinh (duyệt tài liệu, xử lý báo cáo, tự động ẩn tài liệu). |

### Luồng chính

1. Xảy ra sự kiện nghiệp vụ trong hệ thống:
   - **Sự kiện duyệt tài liệu (Luồng 4):** Khi Moderator bấm Duyệt hoặc Từ chối tài liệu -> Hệ thống tạo thông báo gửi đến người đăng: "Tài liệu [Tên tài liệu] đã được duyệt" hoặc "Tài liệu [Tên tài liệu] bị từ chối: [Lý do]".
   - **Sự kiện xử lý báo cáo (Luồng 8):** Khi Moderator xử lý xong báo cáo vi phạm -> Hệ thống gửi thông báo phản hồi cho người báo cáo và gửi thông báo nhắc nhở/cảnh cáo đến người có nội dung bị ẩn hoặc xóa.
   - **Sự kiện tài liệu bị tự động ẩn (Luồng 8):** Khi tài liệu nhận đủ ≥ 3 báo cáo -> Hệ thống tự tạo thông báo cho tác giả và thông báo cho ban kiểm duyệt để xử lý gấp.
2. Backend tự động chèn bản ghi mới vào bảng `THONG_BAO` với `da_doc = false`.
3. Khi người dùng mở app hoặc kéo làm mới, API trả về danh sách có thông báo mới kèm số badge tương ứng.

### Ghi chú kỹ thuật

- Bảng CSDL đề xuất: `THONG_BAO (ma_thong_bao, ma_nguoi_dung, tieu_de, noi_dung, loai_thong_bao, ma_doi_tuong_lien_ket, loai_doi_tuong, da_doc, ngay_tao)`.
- Các loại `loai_thong_bao`: `document_approved`, `document_rejected`, `report_resolved`, `system_broadcast`.
- Không bắt buộc dùng push notification phức tạp qua FCM máy ảo, chỉ cần cơ chế in-app notification lưu CSDL và query API là đủ đáp ứng tốt đồ án môn học.