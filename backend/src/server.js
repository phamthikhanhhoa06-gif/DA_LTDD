require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');

// Cấu hình Firebase Admin & Database
require('./config/firebaseAdmin');
require('./config/db');

const app = express();

// Cấu hình CORS
const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',')
  : true;

app.use(cors({
  origin: corsOrigin,
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));

// Static uploads folder (truy cập tài liệu, avatar, ảnh phản hồi...)
app.use(
  '/uploads',
  express.static(path.join(__dirname, '../uploads'))
);

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Student Docs API'
  });
});

// ==================== ROUTES ====================

// Auth & Profile
app.use('/api/auth', require('./routes/auth'));
app.use('/api/profile', require('./routes/profile'));

// Tài liệu (Bao gồm router mở rộng: signed URL, đếm view/download, rating)
app.use('/api/documents', require('./routes/documentExtensions').router);
app.use('/api/documents', require('./routes/documents'));

// Thông báo in-app & Góp ý/Phản hồi
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/feedback', require('./routes/feedback'));
app.use('/api/social', require('./routes/social'));

// Quản trị Admin
app.use('/api/admin/users', require('./routes/adminUsers'));
app.use('/api/admin/schools', require('./routes/adminSchools'));
app.use('/api/admin/stats', require('./routes/adminStats'));
app.use('/api/admin/audit-logs', require('./routes/adminAudit'));

// ==================== MIDDLEWARE XỬ LÝ LỖI ====================

// Xử lý 404
app.use((req, res) => {
  res.status(404).json({
    message: 'API không tồn tại'
  });
});

// Xử lý lỗi hệ thống (500)
app.use((err, req, res, next) => {
  console.error(err);

  res.status(500).json({
    message: 'Lỗi server',
    detail:
      process.env.NODE_ENV === 'production'
        ? undefined
        : err.message
  });
});

// Khởi chạy Server
const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`API running at http://localhost:${port}`);
});