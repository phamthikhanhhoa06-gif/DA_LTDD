const useWindowsAuth = process.env.SQL_TRUSTED === 'true';

// Tự động chuyển đổi thư viện kết nối dựa vào kiểu xác thực
const sql = useWindowsAuth ? require('mssql/msnodesqlv8') : require('mssql');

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