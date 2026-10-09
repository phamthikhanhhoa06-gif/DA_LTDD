const useWindowsAuth = process.env.SQL_TRUSTED === 'true';
const sql = useWindowsAuth ? require('mssql/msnodesqlv8') : require('mssql');

const dbConfig = useWindowsAuth
  ? {
      connectionString:
        `Driver={ODBC Driver 17 for SQL Server};Server=${process.env.SQL_SERVER};` +
        `Database=${process.env.SQL_DATABASE};Trusted_Connection=Yes;TrustServerCertificate=Yes;`,
      pool: { max: 10, min: 0, idleTimeoutMillis: 30000 }
    }
  : {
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

const poolPromise = new sql.ConnectionPool(dbConfig)
  .connect()
  .then(pool => {
    console.log('Connected to SQL Server');
    return pool;
  })
  .catch(err => {
    console.error('SQL Server connection error:', err);
    throw err;
  });

module.exports = {
  sql,
  poolPromise
};
