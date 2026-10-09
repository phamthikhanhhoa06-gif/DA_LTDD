# Use Case Specification — Luồng 11: Nghiệp vụ ngầm của hệ thống

## UC11.1 — Tự động hết hạn Signed URL truy cập tài liệu

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC11.1 |
| **Tên** | Tự động hết hạn Signed URL truy cập file |
| **Actor chính** | Hệ thống (Cloud Storage / Backend Service) |
| **Mô tả** | Đảm bảo link xem/tải trực tiếp file tài liệu gốc từ Cloud Storage chỉ tồn tại trong thời gian ngắn (5 phút). Hết 5 phút, link tự vô hiệu hóa để bảo vệ bản quyền tài liệu và bắt buộc qua xác thực app. |
| **Tiền điều kiện** | Sinh viên đã vượt qua bước kiểm tra quyền và gửi yêu cầu xem/tải tài liệu hợp lệ (ở Luồng 6). |
| **Hậu điều kiện** | Đường link tạm hết hiệu lực sau thời gian quy định. |

### Luồng chính

1. Khi sinh viên bấm Xem trước hoặc Tải tài liệu, app gọi API lấy đường dẫn tải về.
2. Backend kiểm tra quyền của tài khoản (tài khoản không bị khóa, đã đăng nhập).
3. Backend sử dụng Firebase Admin SDK / Cloud Storage SDK sinh một Signed URL có gắn chữ ký bảo mật và thời gian hết hạn (`expires = 5 phút`).
4. Backend trả Signed URL về cho mobile app.
5. App dùng Signed URL để mở xem PDF hoặc tải file về máy trong thời hạn 5 phút.
6. Sau mốc 5 phút kể từ thời điểm tạo, dịch vụ lưu trữ đám mây tự động từ chối mọi request truy cập dùng URL đó (trả lỗi 403 Forbidden / Expired).
7. Nếu người dùng muốn tải lại sau đó, app phải gửi yêu cầu mới lên backend để sinh Signed URL mới.

---

## UC11.2 — Xử lý xác thực Email sinh viên và kiểm tra miền trường

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC11.2 |
| **Tên** | Xử lý logic xác thực Email sinh viên |
| **Actor chính** | Hệ thống (Backend Auth & Firebase Auth) |
| **Mô tả** | Kiểm tra email đăng ký của sinh viên có đuôi miền khớp với trường đại học đã chọn, và đồng bộ trạng thái xác thực `verified` vào CSDL sau khi sinh viên xác thực qua email. |
| **Tiền điều kiện** | Sinh viên đăng ký tài khoản mới (ở Luồng 1). |
| **Hậu điều kiện** | Cột `trang_thai_xac_thuc` chuyển thành `verified` và lưu thời điểm xác thực. |

### Luồng chính

1. **Kiểm tra miền email hợp lệ khi đăng ký:**
   - Khi sinh viên chọn Trường và nhập Email, backend trích xuất tên miền (ví dụ: `2001200001@huit.edu.vn` -> `huit.edu.vn`).
   - Backend so sánh đuôi miền với trường `mien_email_edu` của trường trong bảng `TRUONG_HOC`.
   - Nếu không khớp, backend từ chối đăng ký và trả lỗi yêu cầu dùng đúng email sinh viên của trường.
2. **Gửi email xác thực:**
   - Firebase gửi một email chứa đường link xác nhận đến hòm thư sinh viên.
3. **Đồng bộ trạng thái sau khi xác thực:**
   - Khi sinh viên bấm vào link trong email và quay lại app nhấn "Tôi đã xác thực", app gửi request gọi API `/api/auth/sync-verification`.
   - Backend kiểm tra trạng thái `email_verified` từ Firebase Admin SDK.
   - Nếu `email_verified == true`: Backend cập nhật bảng `NGUOI_DUNG`:
     - `trang_thai_xac_thuc = 'verified'`
     - `ngay_xac_thuc_email = SYSUTCDATETIME()`
   - Backend trả về thông tin user mới, mở khóa toàn bộ quyền tải tài liệu và tương tác cho sinh viên.

### Ngoại lệ

- **E1 — Email chưa được bấm link:** Firebase báo `email_verified = false`, backend giữ nguyên trạng thái `unverified` và app nhắc người dùng kiểm tra hộp thư/spam.

---

## UC11.3 — Tự động ghi nhận nhật ký kiểm toán (Audit Log)

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC11.3 |
| **Tên** | Tự động ghi nhận nhật ký kiểm toán |
| **Actor chính** | Hệ thống (Audit Logging Middleware / Helper) |
| **Mô tả** | Tự động chèn một bản ghi vào bảng `NHAT_KY_KIEM_TOAN` khi người dùng có thẩm quyền (Admin/Moderator) thực hiện các thao tác quản trị hoặc kiểm duyệt nhạy cảm. |
| **Tiền điều kiện** | Một thao tác quản trị/kiểm duyệt được thực thi thành công. |
| **Hậu điều kiện** | Một bản ghi mới được lưu vào bảng `NHAT_KY_KIEM_TOAN`. |

### Luồng chính

1. Quản trị viên hoặc Moderator thực hiện một hành động thông qua API:
   - Duyệt tài liệu hoặc Từ chối tài liệu (kèm lý do) (Luồng 4).
   - Xử lý báo cáo vi phạm: giữ nguyên, ẩn tài liệu, xóa bình luận (Luồng 8).
   - Khóa hoặc mở khóa tài khoản người dùng, phân quyền Moderator (Luồng 8 & 10).
   - Thêm, sửa trường học hoặc khoa (Luồng 10).
2. Sau khi thao tác dữ liệu chính hoàn thành, hàm ghi nhật ký kiểm toán được gọi.
3. Hệ thống chuẩn bị dữ liệu:
   - `ma_nguoi_thuc_hien`: lấy từ thông tin đăng nhập của Admin/Mod.
   - `hanh_dong`: mã hành động (ví dụ: `APPROVE_DOCUMENT`, `REJECT_DOCUMENT`, `LOCK_USER`).
   - `loai_doi_tuong`: `document`, `user`, `report`, `school`...
   - `ma_doi_tuong`: ID của tài liệu, người dùng hoặc danh mục liên quan.
   - `mo_ta_chi_tiet`: tóm tắt chi tiết (lý do từ chối, lý do khóa...).
   - `thoi_gian`: thời gian hiện tại (`SYSUTCDATETIME()`).
4. Hệ thống thực hiện lệnh chèn vào bảng `NHAT_KY_KIEM_TOAN`.

### Ghi chú kỹ thuật

- Việc ghi log kiểm toán được bọc trong khối `try...catch` an toàn để đảm bảo nếu có lỗi ghi log cũng không làm treo hoặc ảnh hưởng đến trải nghiệm của thao tác chính.

---

## UC11.4 — Xử lý đếm lượt xem, lượt tải tài liệu và chống spam

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC11.4 |
| **Tên** | Xử lý đếm lượt xem, lượt tải tài liệu và chống spam |
| **Actor chính** | Hệ thống (Backend Controller / Service) |
| **Mô tả** | Cập nhật tăng số lượt xem và lượt tải của tài liệu khi có sinh viên truy cập, có cơ chế kiểm tra đơn giản để hạn chế việc spam click làm sai lệch số liệu. |
| **Tiền điều kiện** | Người dùng xem chi tiết hoặc tải thành công một tài liệu. |
| **Hậu điều kiện** | Thuộc tính `so_luot_xem` hoặc `so_luot_tai` của tài liệu trong bảng `TAI_LIEU` tăng lên 1. |

### Luồng chính

1. **Khi xem chi tiết tài liệu:**
   - Sinh viên mở màn hình Chi tiết tài liệu (Luồng 6).
   - Backend nhận request xem chi tiết: kiểm tra nếu cùng một user gửi request liên tục trong vòng 5 phút thì không tăng tiếp (chống spam F5).
   - Nếu hợp lệ: Backend chạy lệnh `UPDATE TAI_LIEU SET so_luot_xem = so_luot_xem + 1 WHERE ma_tai_lieu = @id`.
2. **Khi tải tài liệu:**
   - Sinh viên bấm Tải tài liệu và nhận link tải thành công.
   - Backend chạy lệnh `UPDATE TAI_LIEU SET so_luot_tai = so_luot_tai + 1 WHERE ma_tai_lieu = @id`.
3. Số liệu mới được lưu vào CSDL, phục vụ tính năng sắp xếp "Tải nhiều nhất" trong Luồng 5 (Tìm kiếm).

---

## UC11.5 — Tự động tính toán điểm đánh giá trung bình tài liệu

| Mục | Nội dung |
|---|---|
| **Mã Use Case** | UC11.5 |
| **Tên** | Tự động tính toán điểm đánh giá trung bình tài liệu |
| **Actor chính** | Hệ thống (Backend Data Service) |
| **Mô tả** | Tự động tính lại điểm sao trung bình (1–5 sao) và tổng số lượt đánh giá ngay khi có đánh giá mới hoặc cập nhật đánh giá, lưu trực tiếp vào bảng `TAI_LIEU` để tăng tốc độ hiển thị. |
| **Tiền điều kiện** | Sinh viên vừa gửi hoặc sửa đánh giá tài liệu (ở Luồng 7 - UC7.4). |
| **Hậu điều kiện** | Các cột `diem_danh_gia_tb` và `so_luot_danh_gia` trong bảng `TAI_LIEU` mang giá trị mới nhất. |

### Luồng chính

1. Sau khi sinh viên chấm điểm (1–5 sao) thành công, bản ghi trong bảng `DANH_GIA` được lưu.
2. Hệ thống thực hiện truy vấn tổng hợp trên bảng `DANH_GIA` theo `ma_tai_lieu`:
   - Tính tổng số lượt: `COUNT(ma_danh_gia)`.
   - Tính điểm trung bình làm tròn 1 chữ số thập phân: `ROUND(AVG(CAST(so_sao AS FLOAT)), 1)`.
3. Hệ thống cập nhật các giá trị tính được vào bảng `TAI_LIEU`:
   ```sql
   UPDATE TAI_LIEU
   SET diem_danh_gia_tb = @diem_tb,
       so_luot_danh_gia = @so_luot
   WHERE ma_tai_lieu = @ma_tai_lieu;
   ```
4. Khi người dùng khác tìm kiếm hoặc xem chi tiết tài liệu, app đọc trực tiếp `diem_danh_gia_tb` từ bảng `TAI_LIEU` mà không cần tính toán lại từ đầu.