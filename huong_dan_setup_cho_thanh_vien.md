# 📋 Hướng dẫn Setup cho Thành viên sau khi Pull từ GitHub

> [!IMPORTANT]
> Khi push lên GitHub, các file sau **KHÔNG được đẩy lên** (đã nằm trong `.gitignore`):
> - `backend/.env` — cấu hình SQL Server & Firebase
> - `backend/serviceAccountKey.json` — khóa bí mật Firebase
> - `web_admin/.env` — cấu hình Firebase cho Web Admin
> - Tất cả thư mục `node_modules/` (backend & web_admin)
> - Thư mục `.dart_tool/`, `build/` (Flutter)
>
> ➜ Thành viên **bắt buộc phải tự tạo lại** các file này trên máy mình.

---

## 🔧 Yêu cầu cài đặt trước (Prerequisites)

| Công cụ | Phiên bản tối thiểu |
|---|---|
| **Node.js** | >= 18.x |
| **npm** | >= 9.x |
| **Flutter SDK** | >= 3.13.0 |
| **Dart SDK** | >= 3.13.0 |
| **SQL Server** | 2019+ (Express trở lên) |
| **SSMS** | Bất kỳ (hoặc Azure Data Studio) |
| **Android Studio** | Bản mới nhất (cho Emulator) |
| **Git** | Bất kỳ |

---

## Bước 1: Clone dự án

```bash
git clone <URL_REPO_CUA_NHOM>
cd DA_LTDD
```

---

## Bước 2: Thiết lập Database SQL Server

> [!WARNING]
> Mỗi thành viên phải tự tạo database trên SQL Server **của máy mình**.

1. Mở **SSMS**, đăng nhập vào SQL Server instance (ví dụ: `localhost`, User: `sa`, Password: mật khẩu SQL của **máy bạn**).
2. Bấm **New Query** và chạy toàn bộ nội dung file [`backend/DuLieuSV.sql`](file:///d:/DoAn_LapTrinhDiDong/DA_LTDD/backend/DuLieuSV.sql):

```sql
CREATE DATABASE StudentDocs;
GO
USE StudentDocs;
GO
-- ... (toàn bộ script tạo bảng và seed data đã có sẵn trong file)
```

3. Bấm **Execute (F5)**.
4. Kiểm tra: Databases → `StudentDocs` → Tables → phải thấy đủ 3 bảng: `TRUONG_HOC`, `KHOA`, `NGUOI_DUNG`.

> [!CAUTION]
> File `DuLieuSV.sql` đã có sẵn lệnh `INSERT` tạo tài khoản admin với **UID Firebase cố định** (`3FgFaReAUec0DOBzmOnBorThoSc2`). UID này chỉ đúng với project Firebase hiện tại. Nếu nhóm dùng **cùng 1 project Firebase** thì giữ nguyên. Nếu tạo project Firebase mới thì cần thay UID này bằng UID mới từ Firebase Console.

---

## Bước 3: Thiết lập Backend (Node.js)

### 3.1. Cài đặt dependencies

```bash
cd backend
npm install
```

### 3.2. Tạo file `backend/.env`

Tạo file `.env` trong thư mục `backend/` với nội dung:

```env
PORT=3000

SQL_USER=sa
SQL_PASSWORD=<MẬT_KHẨU_SQL_CỦA_MÁY_BẠN>
SQL_SERVER=localhost
SQL_DATABASE=StudentDocs
SQL_PORT=1433
SQL_ENCRYPT=false

FIREBASE_SERVICE_ACCOUNT=./serviceAccountKey.json

CORS_ORIGIN=http://localhost:5173
```

> [!IMPORTANT]
> **`SQL_PASSWORD`** là thứ **duy nhất** mỗi người phải thay đổi — điền mật khẩu SQL Server trên máy của mình. Tất cả các giá trị khác giữ nguyên.

### 3.3. Lấy file `serviceAccountKey.json`

File này là **khóa bí mật Firebase**, không được push lên GitHub. Có **2 cách** để lấy:

| Cách | Thao tác |
|---|---|
| **Cách 1 (Khuyến nghị)** | Nhờ trưởng nhóm **gửi trực tiếp** file `serviceAccountKey.json` qua Zalo/Drive/USB |
| **Cách 2** | Tự tải từ Firebase Console: **Project Settings** → **Service accounts** → **Generate new private key** → Đổi tên thành `serviceAccountKey.json` |

> [!CAUTION]
> **TUYỆT ĐỐI KHÔNG** commit file này lên GitHub! File chứa private key có thể bị khai thác.

Đặt file `serviceAccountKey.json` vào thư mục gốc `backend/`.

### 3.4. Khởi chạy Backend

```bash
npm run dev
```

✅ **Kết quả đúng:**
```
Connected to SQL Server
API running at http://localhost:3000
```

Kiểm tra: mở trình duyệt vào `http://localhost:3000/health` → thấy `{"status":"ok"}`.

---

## Bước 4: Thiết lập Web Admin (React + Vite)

### 4.1. Cài đặt dependencies

```bash
cd web_admin
npm install
```

### 4.2. Tạo file `web_admin/.env`

Tạo file `.env` trong thư mục `web_admin/` với nội dung:

```env
VITE_API_BASE_URL=http://localhost:3000/api

VITE_FIREBASE_API_KEY=AIzaSyCzTHR3LyOg5ME9ACFm8WWfEtMzeD4Cx5I
VITE_FIREBASE_AUTH_DOMAIN=do-an-di-dong-bef14.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=do-an-di-dong-bef14
VITE_FIREBASE_STORAGE_BUCKET=do-an-di-dong-bef14.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=1035658548492
VITE_FIREBASE_APP_ID=1:1035658548492:web:7e908fc140f036a80c2529
```

> [!NOTE]
> Các giá trị Firebase ở trên **giống nhau cho tất cả thành viên** vì cả nhóm dùng chung 1 Firebase project. Chỉ cần copy nguyên y như trên.

### 4.3. Khởi chạy Web Admin

```bash
npm run dev
```

✅ Mở trình duyệt vào `http://localhost:5173` → Đăng nhập với:
- Email: `admin@huit.edu.vn`
- Password: `AdminPassword@123`

---

## Bước 5: Thiết lập Flutter Mobile App

### 5.1. Cài đặt dependencies

```bash
cd mobile_app
flutter pub get
```

### 5.2. Kiểm tra file `firebase_options.dart`

File [`lib/firebase_options.dart`](file:///d:/DoAn_LapTrinhDiDong/DA_LTDD/mobile_app/lib/firebase_options.dart) **đã được push lên GitHub** (không nằm trong `.gitignore`) nên **KHÔNG cần cấu hình lại**. File này chứa cấu hình Firebase cho tất cả các nền tảng.

### 5.3. Cấu hình API URL (quan trọng!)

Mở file [`lib/core/app_config.dart`](file:///d:/DoAn_LapTrinhDiDong/DA_LTDD/mobile_app/lib/core/app_config.dart):

```dart
class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3000/api',
  );
}
```

| Trường hợp chạy | Giá trị `defaultValue` |
|---|---|
| **Android Emulator** | `http://10.0.2.2:3000/api` ✅ (giữ nguyên) |
| **Máy thật Android qua USB** | `http://<IP_MÁY_TÍNH>:3000/api` (ví dụ: `http://192.168.1.5:3000/api`) |

> [!TIP]
> Để lấy IP máy tính: mở CMD → gõ `ipconfig` → tìm dòng **IPv4 Address** trong phần Wi-Fi/Ethernet.

### 5.4. Khởi chạy Flutter App

```bash
# Bật Android Emulator trước (hoặc cắm điện thoại USB Debugging)
flutter run
```

✅ App hiển thị màn hình Đăng nhập.

---

## 📊 Bảng tổng hợp: File nào cần tạo/thay đổi

| File | Bị gitignore? | Thành viên cần làm gì? |
|---|:---:|---|
| `backend/.env` | ✅ Có | **Tự tạo mới** — chỉ đổi `SQL_PASSWORD` |
| `backend/serviceAccountKey.json` | ✅ Có | **Nhận từ trưởng nhóm** hoặc tải từ Firebase Console |
| `web_admin/.env` | ✅ Có | **Tự tạo mới** — copy y nguyên nội dung ở Bước 4.2 |
| `backend/node_modules/` | ✅ Có | Chạy `npm install` trong `backend/` |
| `web_admin/node_modules/` | ✅ Có | Chạy `npm install` trong `web_admin/` |
| `mobile_app/.dart_tool/` | ✅ Có | Chạy `flutter pub get` trong `mobile_app/` |
| `mobile_app/lib/firebase_options.dart` | ❌ Không | **Không cần làm gì** — đã có sẵn |
| `mobile_app/lib/core/app_config.dart` | ❌ Không | **Có thể cần đổi** IP nếu chạy máy thật |
| `backend/DuLieuSV.sql` | ❌ Không | **Chạy script này** trên SSMS máy mình |

---

## ⚡ Lệnh chạy nhanh (Quick Start)

Sau khi đã tạo đủ các file `.env` và `serviceAccountKey.json`:

```bash
# Terminal 1 — Backend
cd backend
npm install
npm run dev

# Terminal 2 — Web Admin
cd web_admin
npm install
npm run dev

# Terminal 3 — Flutter App
cd mobile_app
flutter pub get
flutter run
```

---

## ❓ Lỗi thường gặp

| Lỗi | Nguyên nhân | Cách sửa |
|---|---|---|
| `Cannot connect to SQL Server` | Sai mật khẩu hoặc SQL Server chưa bật TCP/IP | Kiểm tra `SQL_PASSWORD` trong `.env`. Vào SQL Server Configuration Manager → bật **TCP/IP** trên port 1433 |
| `Firebase: Error (auth/invalid-api-key)` | Thiếu hoặc sai file `.env` của web_admin | Copy đúng các giá trị Firebase vào `web_admin/.env` |
| `SocketException: Connection refused` (Flutter) | Backend chưa chạy hoặc sai IP | Đảm bảo backend đang chạy. Nếu dùng máy thật, đổi IP trong `app_config.dart` |
| `serviceAccountKey.json not found` | Chưa đặt file vào thư mục backend | Lấy file từ trưởng nhóm hoặc Firebase Console |
| `flutter pub get` lỗi version | Flutter SDK quá cũ | Chạy `flutter upgrade` để cập nhật SDK >= 3.13.0 |
