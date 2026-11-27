const useWindowsAuth = process.env.SQL_TRUSTED === 'true';

// Tự động chuyển đổi thư viện kết nối dựa vào kiểu xác thực
const sql = useWindowsAuth ? require('mssql/msnodesqlv8') : require('mssql');

// msnodesqlv8 trả các cột IDENTITY (INT) và BIGINT dưới dạng chuỗi ("1", "2"...).
// Chuẩn hóa về kiểu Number ngay tại tầng DB để mọi phép so sánh === trên Backend
// và parse JSON (int?) trên Flutter Mobile App đều hoạt động chính xác 100%.
if (useWindowsAuth && sql.Request && !sql.Request.prototype._intNormalized) {
  const INT_COLUMN_KEYS = new Set([
    'ma_truong',
    'ma_khoa',
    'ma_nguoi_dung',
    'ma_mon_hoc',
    'ma_loai',
    'ma_loai_tai_lieu',
    'ma_tai_lieu',
    'ma_tai_lieu_lien_quan',
    'ma_kiem_duyet',
    'ma_tai_xuong',
    'ma_binh_luan',
    'ma_binh_luan_goc',
    'ma_danh_gia',
    'ma_bao_cao',
    'ma_thong_bao',
    'ma_tham_chieu',
    'ma_nhat_ky',
    'ma_thuc_the',
    'ma_nguoi_thuc_hien',
    'ma_nguoi_dang',
    'ma_nguoi_duyet',
    'ma_nguoi_bao_cao',
    'ma_nguoi_xu_ly',
    'ma_nguoi_phan_hoi',
    'ma_nguoi_vi_pham',
    'ma_gop_y',
    'ma_muc',
    'dung_luong',
    'luot_xem',
    'luot_tai',
    'so_luot_danh_gia',
    'so_sao',
    'total',
    'total_records',
    'total_filtered',
    'total_unread',
    'unread_count',
    'so_tai_lieu',
    'so_luot_tai',
    'so_luot_xem',
    'so_khoa',
    'so_nguoi_dung',
    'so_sinh_vien'
  ]);

  const normalizeRows = (rows) => {
    if (!Array.isArray(rows)) return;
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      for (const key of Object.keys(row)) {
        if (
          INT_COLUMN_KEYS.has(key) &&
          typeof row[key] === 'string' &&
          /^-?\d+$/.test(row[key])
        ) {
          const num = Number(row[key]);
          if (Number.isSafeInteger(num)) {
            row[key] = num;
          }
        }
      }
    }
  };

  const originalQuery = sql.Request.prototype.query;
  sql.Request.prototype.query = function (...args) {
    const resPromise = originalQuery.apply(this, args);
    if (resPromise && typeof resPromise.then === 'function') {
      return resPromise.then((result) => {
        if (result) {
          if (Array.isArray(result.recordsets)) {
            for (const rs of result.recordsets) normalizeRows(rs);
          } else if (Array.isArray(result.recordset)) {
            normalizeRows(result.recordset);
          }
        }
        return result;
      });
    }
    return resPromise;
  };
  sql.Request.prototype._intNormalized = true;
}

const odbcDriver = process.env.SQL_DRIVER || 'ODBC Driver 17 for SQL Server';

// Cấu hình kết nối SQL Server
const dbConfig = useWindowsAuth
  ? {
      // Kết nối bằng Windows Authentication
      connectionString:
        `Driver={${odbcDriver}};Server=${process.env.SQL_SERVER};` +
        `Database=${process.env.SQL_DATABASE};Trusted_Connection=Yes;TrustServerCertificate=Yes;`,
      pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
      }
    }
  : {
      // Kết nối bằng SQL Server Authentication (User & Password)
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      server: process.env.SQL_SERVER,
      database: process.env.SQL_DATABASE,
      port: Number(process.env.SQL_PORT || 1433),
      pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
      },
      options: {
        encrypt: process.env.SQL_ENCRYPT === 'true',
        trustServerCertificate: true
      }
    };

// Khởi tạo Connection Pool
const poolPromise = new sql.ConnectionPool(dbConfig)
  .connect()
  .then(pool => {
    console.log(
      `Connected to SQL Server (${useWindowsAuth ? 'Windows Auth' : 'SQL Auth'})`
    );
    return pool;
  })
  .catch(err => {
    console.error('SQL Server connection error:', err.message || err);
    throw err;
  });

module.exports = {
  sql,
  poolPromise
};