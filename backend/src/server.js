require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');

// Cấu hình Firebase Admin & Database SQL Server
require('./config/firebaseAdmin');
require('./config/db');

const app = express();

// Cấu hình CORS (Cho phép kết nối từ Admin Portal & App Flutter)
const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',')
  : true;

app.use(cors({
  origin: corsOrigin,
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));

// Thư mục tĩnh công khai (chỉ phục vụ avatar và ảnh góp ý)
// File tài liệu gốc (/uploads/documents) được bảo vệ qua Signed URL 5 phút (UC11.1 / UC-D23)
app.use('/uploads/documents', (req, res) => {
  res.status(403).json({
    message: 'Không được phép truy cập trực tiếp file tài liệu. Vui lòng dùng Signed URL hợp lệ.'
  });
});
app.use(
  '/uploads/avatars',
  express.static(path.join(__dirname, '../uploads/avatars'))
);
app.use(
  '/uploads/feedback',
  express.static(path.join(__dirname, '../uploads/feedback'))
);

// Health check API
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Student Docs API'
  });
});

// ==================== KHAI BÁO ROUTES ====================

// 1. Xác thực & Hồ sơ người dùng
app.use('/api/auth', require('./routes/auth'));
app.use('/api/profile', require('./routes/profile'));

// 2. Quản lý Tài liệu (Bao gồm Signed URL, đếm view/download, rating)
app.use('/api/documents', require('./routes/documentExtensions').router);
app.use('/api/documents', require('./routes/documents'));

// 3. Tính năng Tương tác & Cộng đồng (Tìm kiếm, Bình luận, Rating, Báo cáo vi phạm)
app.use('/api/social', require('./routes/social'));

// 4. Thông báo in-app & Góp ý/Phản hồi
const notificationsRouter = require('./routes/notifications');
app.use('/api/notifications', notificationsRouter);
app.use('/api/feedback', require('./routes/feedback'));

// 5. Quản trị Admin (Người dùng, Trường học/Khoa, Thống kê, Audit log, Thông báo)
app.use('/api/admin/users', require('./routes/adminUsers'));
app.use('/api/admin/schools', require('./routes/adminSchools'));
app.use('/api/admin/stats', require('./routes/adminStats'));
app.use('/api/admin/audit-logs', require('./routes/adminAudit'));
app.use('/api/admin/notifications', notificationsRouter.adminRouter);

// ==================== MIDDLEWARE XỬ LÝ LỖI ====================

// Xử lý 404 - Endpoint không tồn tại
app.use((req, res) => {
  res.status(404).json({
    message: 'API không tồn tại'
  });
});

// Xử lý 500 - Lỗi hệ thống Server
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err);

  res.status(500).json({
    message: 'Lỗi server',
    detail:
      process.env.NODE_ENV === 'production'
        ? undefined
        : err.message
  });
});

// Khởi chạy Server Node.js
const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`API running at http://localhost:${port}`);
});
