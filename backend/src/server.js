require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');

require('./config/firebaseAdmin');
require('./config/db');

const app = express();

const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',')
  : true;

app.use(cors({
  origin: corsOrigin,
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));

// Static uploads folder
app.use(
  '/uploads',
  express.static(path.join(__dirname, 'uploads'))
);

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Student Docs API'
  });
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/profile', require('./routes/profile'));
app.use('/api/documents', require('./routes/documents'));
app.use('/api/admin/users', require('./routes/adminUsers'));
app.use('/api/admin/schools', require('./routes/adminSchools'));

app.use((req, res) => {
  res.status(404).json({
    message: 'API không tồn tại'
  });
});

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

const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`API running at http://localhost:${port}`);
});