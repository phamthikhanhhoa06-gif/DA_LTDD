

# ĐẶC TẢ CHỨC NĂNG HỆ THỐNG  
## Luồng Đăng ký / Xác thực email / Đăng nhập

### Phạm vi và tác nhân

**Phạm vi hệ thống:** Mobile App và Backend API. Firebase Authentication, email client/trình duyệt và dịch vụ sinh trắc học là các hệ thống bên ngoài.

| Tác nhân | Vai trò |
|---|---|
| **Khách** | Người chưa có tài khoản hoặc người đã đăng ký nhưng chưa xác thực email |
| **Sinh viên** | Người dùng có tài khoản, thực hiện đăng nhập/đăng xuất |
| **Firebase Authentication** | Tạo tài khoản, xác thực email/mật khẩu, gửi verification link, quản lý `emailVerified`, cấp ID Token |
| **Dịch vụ sinh trắc học trên thiết bị** | Xác thực vân tay/FaceID |

Backend API và CSDL là các thành phần bên trong phạm vi hệ thống, không phải tác nhân. Email client/trình duyệt xuất hiện trong Sequence Diagram vì người dùng bấm verification link ở bên ngoài ứng dụng.

### Quy tắc nghiệp vụ chung

- Firebase Authentication quản lý mật khẩu. App không gửi mật khẩu tới Backend.
- CSDL hệ thống không lưu mật khẩu, mật khẩu băm hoặc OTP.
- Email phải thuộc miền EDU của trường tương ứng.
- Xác thực email bằng verification link, không dùng OTP.
- Backend dùng Firebase Admin SDK xác minh ID Token, không tin trạng thái `emailVerified` do app tự gửi.
- Người dùng được đồng bộ vào `NGUOI_DUNG` với trạng thái `verified` sau khi Backend xác nhận token, email đã xác thực và miền EDU hợp lệ.
- Tài khoản `locked` không được vào hệ thống.

### Quan hệ Use Case được sử dụng trong bản đặc tả này

- UC01 `<<include>>` UC05, UC06.
- UC02 `<<include>>` UC05, UC08, UC09.
- UC03 `<<include>>` UC09.
- UC07 `<<extend>>` UC02 và `<<include>>` UC06.
- UC09 `<<include>>` UC10.
- UC11 `<<extend>>` UC03.
- UC04 không có `include` hoặc `extend`.

---

# 1. UC01 – Đăng ký tài khoản

- **Use case ID:** UC01  
- **Tác nhân chính:** Khách  
- **Tác nhân hỗ trợ:** Firebase Authentication  
- **Tổng quan:** Khách nhập email EDU, mật khẩu và trường. Ứng dụng kiểm tra định dạng, Backend kiểm tra miền EDU. Nếu hợp lệ, ứng dụng tạo tài khoản Firebase và yêu cầu Firebase gửi verification link.  
- **Độ ưu tiên:** Cao  
- **Mối quan hệ:**
  - **Tác nhân:** Khách, Firebase Authentication.
  - **Include:** UC05 – Kiểm tra email EDU hợp lệ; UC06 – Gửi email xác thực.
  - **Extend:** Không.

### Dòng sự kiện chính

1. Khách mở ứng dụng và chọn **Đăng ký**.
2. Hệ thống hiển thị biểu mẫu đăng ký.
3. Khách nhập email EDU, mật khẩu và chọn trường.
4. Ứng dụng kiểm tra định dạng email và các trường bắt buộc.
5. Ứng dụng gửi `{email, ma_truong}` tới Backend để thực hiện UC05.
6. Backend lấy miền email EDU của trường và xác nhận email hợp lệ.
7. Backend trả kết quả hợp lệ cho ứng dụng.
8. Ứng dụng gọi Firebase `createUserWithEmailAndPassword(email, password)`.
9. Firebase tạo tài khoản và trả về `uid_firebase`; `emailVerified = false`.
10. Ứng dụng thực hiện UC06. Firebase gửi verification link tới email EDU.
11. Ứng dụng hiển thị màn hình **Chờ xác thực email**.

### Dòng sự kiện phụ

**Biến thể**

- **10a. Người dùng chưa nhận được email:** Sau khi vào màn hình chờ xác thực, người dùng có thể thực hiện UC07 – Gửi lại email xác thực.

**Ngoại lệ**

- **4a. Email sai định dạng hoặc thiếu dữ liệu:** Ứng dụng báo lỗi và yêu cầu nhập lại; không gọi Backend.
- **6a. Email không thuộc miền EDU:** Backend trả `400 EMAIL_NOT_EDU`; ứng dụng báo lỗi và dừng đăng ký.
- **8a. Email đã tồn tại:** Firebase trả lỗi `email-already-in-use`; ứng dụng thông báo email đã được sử dụng.
- **10b. Không gửi được email xác thực:** Firebase trả lỗi; tài khoản Firebase có thể đã được tạo nhưng vẫn chưa xác thực. Người dùng có thể thử lại bằng UC07.

### Tiền điều kiện

- Thiết bị có kết nối Internet.
- Trường đã có miền EDU được cấu hình trong `TRUONG_HOC.mien_email_edu`.
- Khách chưa đăng nhập vào ứng dụng.

### Hậu điều kiện

- Tài khoản Firebase được tạo với `emailVerified = false`.
- Firebase đã tiếp nhận yêu cầu gửi verification link hoặc ứng dụng đã thông báo lỗi gửi email.
- Chưa tạo bản ghi `NGUOI_DUNG` ở trạng thái `verified`.
- Mật khẩu không được gửi tới Backend hoặc lưu trong CSDL hệ thống.

---

# 2. UC02 – Xác thực email

- **Use case ID:** UC02  
- **Tác nhân chính:** Khách đã đăng ký, chưa xác thực email  
- **Tác nhân hỗ trợ:** Firebase Authentication  
- **Tổng quan:** Người dùng bấm verification link trong email, quay lại ứng dụng và chọn **Tôi đã xác thực**. Ứng dụng kiểm tra trạng thái Firebase, lấy ID Token mới và yêu cầu Backend đồng bộ tài khoản.  
- **Độ ưu tiên:** Cao  
- **Mối quan hệ:**
  - **Tác nhân:** Khách đã đăng ký, Firebase Authentication.
  - **Include:** UC05 – Kiểm tra email EDU hợp lệ; UC08 – Kiểm tra trạng thái `emailVerified`; UC09 – Đồng bộ tài khoản về Backend.
  - **Extend:** UC07 – Gửi lại email xác thực.

### Dòng sự kiện chính

1. Người dùng mở email EDU và bấm verification link.
2. Email client/trình duyệt mở link do Firebase cung cấp.
3. Firebase xác thực link và cập nhật `emailVerified = true`.
4. Người dùng quay lại ứng dụng và chọn **Tôi đã xác thực**.
5. Ứng dụng thực hiện UC08 bằng cách gọi `currentUser.reload()`.
6. Firebase trả về trạng thái mới nhất của `emailVerified`.
7. Nếu `emailVerified = true`, ứng dụng gọi `getIdToken(forceRefresh: true)`.
8. Ứng dụng gửi `POST /auth/sync` kèm `Authorization: Bearer <ID Token>` và `ma_truong`.
9. Backend thực hiện UC10 để xác minh ID Token.
10. Backend xác nhận claim `email_verified`, thực hiện UC05 để kiểm tra miền EDU theo trường.
11. Nếu hợp lệ, Backend tạo/cập nhật bản ghi `NGUOI_DUNG`, gồm `uid_firebase`, email, trường, trạng thái `verified` và ngày xác thực.
12. Backend trả thông tin người dùng cho ứng dụng.
13. Ứng dụng chuyển người dùng sang bước hoàn thiện hồ sơ.

### Dòng sự kiện phụ

**Biến thể**

- **6a. `emailVerified = false`:** Ứng dụng thông báo người dùng chưa bấm link và tiếp tục ở màn hình chờ xác thực.
- **Trước bước 4. Người dùng chưa nhận email:** Người dùng có thể thực hiện UC07 để gửi lại verification link.

**Ngoại lệ**

- **1a. Link không hợp lệ hoặc hết hạn:** Firebase hiển thị lỗi; người dùng quay lại ứng dụng và có thể thực hiện UC07.
- **9a. ID Token không hợp lệ hoặc hết hạn:** Backend trả `401 Unauthorized`; ứng dụng yêu cầu người dùng đăng nhập lại.
- **10a. `email_verified = false` hoặc email sai miền EDU:** Backend trả `403 Forbidden`; không ghi nhận tài khoản ở trạng thái `verified`.

### Tiền điều kiện

- Tài khoản Firebase đã được tạo.
- Firebase đã gửi hoặc có thể gửi lại verification link.
- Ứng dụng có phiên người dùng Firebase để gọi `reload()` và lấy ID Token.
- Thiết bị có kết nối Internet.

### Hậu điều kiện

- Nếu thành công, bản ghi `NGUOI_DUNG` được tạo/cập nhật với `trang_thai_xac_thuc = verified` và `ngay_xac_thuc_email`.
- Nếu không thành công, tài khoản chưa được đồng bộ ở trạng thái `verified`.

---

# 3. UC03 – Đăng nhập

- **Use case ID:** UC03  
- **Tác nhân chính:** Sinh viên  
- **Tác nhân hỗ trợ:** Firebase Authentication  
- **Tổng quan:** Sinh viên đăng nhập bằng email và mật khẩu. Firebase xác thực tài khoản; ứng dụng chuyển người dùng chưa xác thực tới màn hình chờ. Với người dùng đã xác thực, Backend kiểm tra ID Token và trạng thái tài khoản trước khi cho vào hệ thống.  
- **Độ ưu tiên:** Cao  
- **Mối quan hệ:**
  - **Tác nhân:** Sinh viên, Firebase Authentication.
  - **Include:** UC09 – Đồng bộ tài khoản về Backend; UC09 bao gồm UC10.
  - **Extend:** UC11 – Đăng nhập bằng sinh trắc học.

### Dòng sự kiện chính

1. Sinh viên mở màn hình **Đăng nhập**.
2. Sinh viên nhập email, mật khẩu và chọn **Đăng nhập**.
3. Ứng dụng gọi Firebase `signInWithEmailAndPassword(email, password)`.
4. Firebase xác thực và trả về thông tin `User`, gồm `emailVerified`.
5. Nếu `emailVerified = true`, ứng dụng gọi `getIdToken()`.
6. Ứng dụng gửi `POST /auth/sync` kèm `Authorization: Bearer <ID Token>`.
7. Backend thực hiện UC09 và UC10 để xác minh token.
8. Backend tìm/cập nhật bản ghi `NGUOI_DUNG` theo `uid_firebase`.
9. Backend trả về vai trò, trạng thái tài khoản và trạng thái xác thực.
10. Nếu tài khoản đang hoạt động, ứng dụng mở màn hình chính.

### Dòng sự kiện phụ

**Biến thể**

- **4a. `emailVerified = false`:** Ứng dụng chuyển người dùng sang màn hình **Chờ xác thực email** và tiếp tục theo UC02.

**Ngoại lệ**

- **3a. Email hoặc mật khẩu không đúng:** Firebase trả lỗi; ứng dụng thông báo đăng nhập thất bại.
- **7a. ID Token không hợp lệ hoặc hết hạn:** Backend trả `401 Unauthorized`; ứng dụng yêu cầu đăng nhập lại.
- **9a. Tài khoản có trạng thái `locked`:** Backend trả `403 ACCOUNT_LOCKED`; ứng dụng gọi Firebase `signOut()` và thông báo tài khoản đã bị khóa.

### Tiền điều kiện

- Người dùng đã có tài khoản Firebase.
- Thiết bị có kết nối Internet.
- Với người dùng đã xác thực email, bản ghi `NGUOI_DUNG` đã được tạo/cập nhật trong UC02. Vì vậy, yêu cầu `/auth/sync` trong lần đăng nhập này không cần gửi lại `ma_truong`.

### Hậu điều kiện

- Nếu thành công, người dùng có phiên Firebase hợp lệ và được chuyển vào hệ thống theo vai trò, trạng thái tài khoản.
- Nếu email chưa xác thực, người dùng ở màn hình chờ xác thực.
- Nếu tài khoản bị khóa, người dùng không được vào hệ thống và phiên Firebase trên thiết bị được đăng xuất.

---

# 4. UC04 – Đăng xuất

- **Use case ID:** UC04  
- **Tác nhân chính:** Sinh viên đang đăng nhập  
- **Tác nhân hỗ trợ:** Firebase Authentication  
- **Tổng quan:** Sinh viên chọn đăng xuất. Ứng dụng gọi Firebase `signOut()` và đưa người dùng về màn hình đăng nhập.  
- **Độ ưu tiên:** Trung bình  
- **Mối quan hệ:**
  - **Tác nhân:** Sinh viên, Firebase Authentication.
  - **Include:** Không.
  - **Extend:** Không.

### Dòng sự kiện chính

1. Sinh viên chọn **Đăng xuất**.
2. Ứng dụng gọi Firebase `signOut()`.
3. Ứng dụng xóa trạng thái đăng nhập cục bộ.
4. Ứng dụng chuyển về màn hình đăng nhập.

### Dòng sự kiện phụ

**Ngoại lệ**

- **2a. Firebase không thể hoàn tất thao tác đăng xuất:** Ứng dụng thông báo lỗi và cho phép người dùng thử lại.

### Tiền điều kiện

- Sinh viên đang có phiên đăng nhập trên ứng dụng.

### Hậu điều kiện

- Ứng dụng không còn phiên Firebase hiện hành trên thiết bị.
- Các ID Token đã được cấp trước đó không nhất thiết bị thu hồi ngay lập tức; chúng có thể còn hiệu lực đến khi hết hạn.

---

# 5. Đặc tả các Use Case hỗ trợ

## UC05 – Kiểm tra email EDU hợp lệ

- **Use case ID:** UC05  
- **Tác nhân chính:** UC01 hoặc UC02 gọi chức năng này  
- **Tổng quan:** Backend đối chiếu email với miền EDU của trường được chọn.  
- **Độ ưu tiên:** Cao  
- **Mối quan hệ:**
  - **Include:** Được UC01 và UC02 sử dụng.
  - **Extend:** Không.

### Dòng sự kiện chính

1. Backend nhận email và `ma_truong`.
2. Backend lấy `TRUONG_HOC.mien_email_edu` theo trường.
3. Backend so khớp miền email với miền EDU đã cấu hình.
4. Nếu email hợp lệ, Backend trả kết quả thành công.

### Dòng sự kiện phụ

- Email không thuộc miền EDU: Backend trả `400 EMAIL_NOT_EDU` khi được gọi trong UC01; khi được kiểm tra trong bước đồng bộ UC02, Backend từ chối đồng bộ bằng `403 Forbidden`.

### Tiền điều kiện

- Có email và trường cần kiểm tra.
- Trường có miền EDU được cấu hình.

### Hậu điều kiện

- Trả kết quả hợp lệ/không hợp lệ; không tạo tài khoản và không lưu mật khẩu.

---

## UC06 – Gửi email xác thực

- **Use case ID:** UC06  
- **Tác nhân chính:** Ứng dụng  
- **Tác nhân hỗ trợ:** Firebase Authentication  
- **Tổng quan:** Ứng dụng yêu cầu Firebase gửi verification link tới email của tài khoản.  
- **Độ ưu tiên:** Cao  
- **Mối quan hệ:**
  - **Include:** UC01 và UC07.
  - **Extend:** Không.

### Dòng sự kiện chính

1. Ứng dụng gọi Firebase `sendEmailVerification()`.
2. Firebase gửi email chứa verification link.
3. Ứng dụng thông báo thao tác gửi đã được tiếp nhận.

### Dòng sự kiện phụ

- Firebase trả lỗi giới hạn gửi như `too-many-requests`: ứng dụng thông báo người dùng thử lại sau.

### Tiền điều kiện

- Tài khoản Firebase đã được tạo.
- Người dùng chưa xác thực email.

### Hậu điều kiện

- Firebase đã tiếp nhận yêu cầu gửi link hoặc trả lỗi.
- Không tạo/lưu mã OTP.

---

## UC07 – Gửi lại email xác thực

- **Use case ID:** UC07  
- **Tác nhân chính:** Khách đã đăng ký, chưa xác thực email  
- **Tác nhân hỗ trợ:** Firebase Authentication  
- **Tổng quan:** Người dùng yêu cầu gửi lại verification link khi chưa nhận được email.  
- **Độ ưu tiên:** Trung bình  
- **Mối quan hệ:**
  - **Include:** UC06 – Gửi email xác thực.
  - **Extend:** UC02 – Xác thực email.

### Dòng sự kiện chính

1. Người dùng chọn **Gửi lại email xác thực**.
2. Ứng dụng gọi UC06.
3. Firebase tiếp nhận yêu cầu và gửi lại verification link.
4. Ứng dụng thông báo kết quả.

### Dòng sự kiện phụ

- Firebase giới hạn số lần gửi: ứng dụng hiển thị lỗi `too-many-requests` và yêu cầu thử lại sau.

### Tiền điều kiện

- Người dùng có tài khoản Firebase và chưa xác thực email.

### Hậu điều kiện

- Firebase đã tiếp nhận yêu cầu gửi lại link hoặc ứng dụng đã thông báo lỗi.

---

## UC08 – Kiểm tra trạng thái `emailVerified`

- **Use case ID:** UC08  
- **Tác nhân chính:** Ứng dụng theo yêu cầu của người dùng  
- **Tác nhân hỗ trợ:** Firebase Authentication  
- **Tổng quan:** Ứng dụng tải lại thông tin Firebase user để lấy trạng thái xác thực email mới nhất.  
- **Độ ưu tiên:** Cao  
- **Mối quan hệ:**
  - **Include:** UC02.
  - **Extend:** Không.

### Dòng sự kiện chính

1. Người dùng chọn **Tôi đã xác thực**.
2. Ứng dụng gọi `currentUser.reload()`.
3. Firebase trả về trạng thái `emailVerified`.
4. Nếu trạng thái là `true`, ứng dụng tiếp tục UC02; nếu là `false`, ứng dụng giữ người dùng ở màn hình chờ.

### Tiền điều kiện

- Ứng dụng có Firebase user hiện hành.

### Hậu điều kiện

- Ứng dụng nhận được trạng thái email mới nhất từ Firebase.

---

## UC09 – Đồng bộ tài khoản về Backend

- **Use case ID:** UC09  
- **Tác nhân chính:** Ứng dụng  
- **Tác nhân hỗ trợ:** Firebase Authentication, CSDL hệ thống  
- **Tổng quan:** Backend xác minh Firebase ID Token và tạo/cập nhật hoặc truy vấn bản ghi `NGUOI_DUNG`.  
- **Độ ưu tiên:** Cao  
- **Mối quan hệ:**
  - **Include:** UC10 – Xác minh Firebase ID Token.
  - **Được gọi bởi:** UC02 và UC03; UC11 sử dụng phần xử lý sau xác thực chung của UC03.

### Dòng sự kiện chính

1. Ứng dụng gọi `POST /auth/sync` và gửi Firebase ID Token trong header Bearer.
2. Nếu là lần đồng bộ đầu tiên sau xác thực email, ứng dụng gửi thêm `ma_truong`.
3. Backend thực hiện UC10 để xác minh ID Token.
4. Backend lấy `uid`, email và `email_verified` từ token đã xác minh.
5. Trong lần đồng bộ đầu tiên, Backend xác nhận email đã verified và miền EDU hợp lệ theo UC05.
6. Backend tạo/cập nhật `NGUOI_DUNG` theo `uid_firebase`.
7. Backend giữ nguyên vai trò và trạng thái khóa hiện có; không tự mở khóa tài khoản.
8. Backend trả thông tin người dùng cho ứng dụng.

### Dòng sự kiện phụ

- Token không hợp lệ hoặc hết hạn: Backend trả `401 Unauthorized`.
- Email chưa được xác thực hoặc không hợp lệ theo miền EDU: Backend từ chối đồng bộ.
- Tài khoản bị khóa trong quá trình đăng nhập: Backend trả `403 ACCOUNT_LOCKED`.

### Tiền điều kiện

- Ứng dụng gửi ID Token.
- Với lần đồng bộ đầu tiên, yêu cầu có `ma_truong`.
- Với lần đăng nhập thông thường, bản ghi người dùng đã được tạo trong UC02.

### Hậu điều kiện

- Bản ghi người dùng được tạo/cập nhật hoặc thông tin người dùng được trả về.
- Mật khẩu và ID Token không được lưu vào bảng `NGUOI_DUNG`.

---

## UC10 – Xác minh Firebase ID Token

- **Use case ID:** UC10  
- **Tác nhân chính:** Backend API  
- **Tác nhân hỗ trợ:** Firebase Authentication Admin SDK  
- **Tổng quan:** Backend xác minh ID Token để lấy danh tính và các claim đáng tin cậy của người dùng.  
- **Độ ưu tiên:** Cao  
- **Mối quan hệ:**
  - **Include:** UC09.
  - **Extend:** Không.

### Dòng sự kiện chính

1. Backend lấy ID Token từ header `Authorization: Bearer`.
2. Backend gọi Firebase Admin SDK `verifyIdToken()`.
3. Firebase xác minh token và trả về các claim, gồm `uid`, email và `email_verified`.
4. Backend chuyển thông tin xác minh cho UC09.

### Dòng sự kiện phụ

- Thiếu token, token không hợp lệ hoặc hết hạn: Backend trả `401 Unauthorized`.

### Tiền điều kiện

- Request có Firebase ID Token.

### Hậu điều kiện

- Backend xác định được danh tính người dùng hoặc từ chối request.
- Token không được lưu trong CSDL nghiệp vụ.

---

## UC11 – Đăng nhập bằng sinh trắc học

- **Use case ID:** UC11  
- **Tác nhân chính:** Sinh viên  
- **Tác nhân hỗ trợ:** Dịch vụ sinh trắc học trên thiết bị, Firebase Authentication  
- **Tổng quan:** Sinh viên dùng vân tay/FaceID để mở khóa phiên Firebase hiện có trên thiết bị, sau đó ứng dụng gọi Backend để đồng bộ/xác nhận người dùng.  
- **Độ ưu tiên:** Trung bình  
- **Mối quan hệ:**
  - **Extend:** UC03 – Đăng nhập.
  - Sau khi xác thực sinh trắc học thành công, tiếp tục phần đồng bộ của UC03/UC09.

### Dòng sự kiện chính

1. Sinh viên mở ứng dụng đã bật đăng nhập sinh trắc học.
2. Ứng dụng gọi dịch vụ sinh trắc học `authenticate()`.
3. Nếu xác thực thành công, ứng dụng lấy ID Token từ Firebase session hiện có.
4. Ứng dụng gọi `POST /auth/sync` kèm ID Token.
5. Backend xử lý UC09 và trả thông tin người dùng.
6. Ứng dụng mở màn hình chính.

### Dòng sự kiện phụ

- Xác thực sinh trắc học thất bại hoặc bị hủy: ứng dụng hiển thị form đăng nhập bằng email/mật khẩu.
- Không còn phiên Firebase hoặc không lấy được ID Token: ứng dụng yêu cầu đăng nhập lại bằng email/mật khẩu.
- Tài khoản bị khóa: Backend từ chối truy cập.

### Tiền điều kiện

- Thiết bị hỗ trợ sinh trắc học.
- Người dùng đã bật chức năng và có Firebase session được lưu trên thiết bị.

### Hậu điều kiện

- Nếu thành công, người dùng được vào hệ thống.
- Dữ liệu sinh trắc học không được gửi lên Backend hoặc Firebase.

