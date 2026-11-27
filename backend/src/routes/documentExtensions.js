const express = require('express');
const path = require('path');
const fs = require('fs');
const { sql, poolPromise } = require('../config/db');
const {
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireVerifiedUser
} = require('../middlewares/auth');
const { auth: firebaseAuth } = require('../config/firebaseAdmin');
const {
  generateDownloadSignedToken,
  verifyDownloadSignedToken,
  EXPIRES_IN_SECONDS
} = require('../utils/signedUrl');
const {
  shouldIncrementView,
  extractViewerKey
} = require('../utils/viewTracker');

const router = express.Router();

/**
 * Helper lấy đường dẫn vật lý của file trên server
 */
function getLocalFilePath(linkFile) {
  if (!linkFile) return null;
  // linkFile dạng /uploads/documents/filename.pdf
  const filename = path.basename(linkFile);
  return path.resolve(__dirname, '../../uploads/documents', filename);
}

/**
 * Helper đảm bảo tính nhất quán emailVerified giữa Firebase Auth và MSSQL
 */
async function ensureEmailVerifiedConsistent(req) {
  try {
    if (!req.currentUser) return;
    if (req.currentUser.trang_thai_xac_thuc !== 'verified') {
      const fbUser = await firebaseAuth.getUser(req.firebaseToken.uid);
      if (fbUser.emailVerified) {
        const pool = await poolPromise;
        await pool.request()
          .input('uid', sql.VarChar(128), req.firebaseToken.uid)
          .query(`
            UPDATE NGUOI_DUNG
            SET trang_thai_xac_thuc = 'verified',
                ngay_xac_thuc_email = COALESCE(ngay_xac_thuc_email, SYSUTCDATETIME()),
                ngay_cap_nhat = SYSUTCDATETIME()
            WHERE uid_firebase = @uid;
          `);
        req.currentUser.trang_thai_xac_thuc = 'verified';
      }
    }
  } catch (err) {
    console.warn('[EMAIL CONSISTENCY] Không thể đồng bộ trạng thái emailVerified:', err.message);
  }
}

/**
 * 1. GET /api/documents/:id/signed-download-link
 * Tạo Signed URL tải file có thời hạn đúng 5 phút
 */
router.get(
  '/:id/signed-download-link',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  async (req, res, next) => {
    try {
      await ensureEmailVerifiedConsistent(req);
      if (req.currentUser.trang_thai_xac_thuc !== 'verified') {
        return res.status(403).json({ message: 'Tài khoản chưa xác thực email EDU' });
      }

      const maTaiLieu = Number(req.params.id);
      if (!Number.isInteger(maTaiLieu) || maTaiLieu <= 0) {
        return res.status(400).json({ message: 'Mã tài liệu không hợp lệ' });
      }

      const pool = await poolPromise;
      const result = await pool.request()
        .input('id', sql.Int, maTaiLieu)
        .query(`
          SELECT ma_tai_lieu, tieu_de, link_file, trang_thai, da_xoa
          FROM TAI_LIEU
          WHERE ma_tai_lieu = @id
        `);

      const document = result.recordset[0];
      if (!document || document.da_xoa) {
        return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
      }

      if (document.trang_thai !== 'approved') {
        return res.status(403).json({ message: 'Tài liệu chưa được duyệt nên chưa thể tải xuống' });
      }

      const { token, expiresAt, expiresInSeconds } = generateDownloadSignedToken(
        maTaiLieu,
        req.currentUser.ma_nguoi_dung
      );

      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const downloadSignedUrl = `${baseUrl}/api/documents/${maTaiLieu}/download-file?token=${encodeURIComponent(token)}`;

      res.json({
        message: 'Tạo link tải bảo mật (Signed URL 5 phút) thành công',
        signed_download_url: downloadSignedUrl,
        token,
        expires_at: expiresAt,
        expires_in_seconds: expiresInSeconds
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * 2. GET /api/documents/:id/download-file
 * Tải file trực tiếp và kiểm tra vô hiệu hóa Signed URL sau 5 phút
 * Tự động đếm lượt tải server-side và ghi lịch sử tải
 */
router.get('/:id/download-file', async (req, res, next) => {
  try {
    const maTaiLieu = Number(req.params.id);
    const token = req.query.token;

    if (!token) {
      return res.status(401).json({
        message: 'Yêu cầu bị từ chối: Thiếu Signed Token tải file'
      });
    }

    // Xác thực token và thời hạn 5 phút
    const verifyResult = verifyDownloadSignedToken(token, maTaiLieu);
    if (!verifyResult.valid) {
      return res.status(403).json({
        message: verifyResult.error || 'Signed URL không hợp lệ hoặc đã hết hạn sau 5 phút',
        expired: !!verifyResult.expired
      });
    }

    const pool = await poolPromise;
    const result = await pool.request()
      .input('id', sql.Int, maTaiLieu)
      .query(`
        SELECT ma_tai_lieu, tieu_de, link_file, dinh_dang_file
        FROM TAI_LIEU
        WHERE ma_tai_lieu = @id AND da_xoa = 0 AND trang_thai = 'approved'
      `);

    const document = result.recordset[0];
    if (!document || !document.link_file) {
      return res.status(404).json({ message: 'Tài liệu không tồn tại trên hệ thống' });
    }

    const localPath = getLocalFilePath(document.link_file);
    if (!localPath || !fs.existsSync(localPath)) {
      return res.status(404).json({ message: 'File tài liệu không tìm thấy trên máy chủ' });
    }

    // Tăng lượt tải server-side và ghi lịch sử tải nếu token yêu cầu tự đếm (autoCount = true)
    // Khi tải từ app Flutter (/download -> /download-complete), autoCount = false để tránh đếm trùng.
    if (verifyResult.autoCount !== false) {
      const maNguoiDung = verifyResult.maNguoiDung;
      try {
        await pool.request()
          .input('ma_tai_lieu', sql.Int, maTaiLieu)
          .input('ma_nguoi_dung', sql.Int, maNguoiDung)
          .query(`
            UPDATE TAI_LIEU
            SET luot_tai = luot_tai + 1,
                ngay_cap_nhat = SYSUTCDATETIME()
            WHERE ma_tai_lieu = @ma_tai_lieu;

            INSERT INTO LICH_SU_TAI (ma_nguoi_dung, ma_tai_lieu, ngay_tai)
            VALUES (@ma_nguoi_dung, @ma_tai_lieu, SYSUTCDATETIME());
          `);
      } catch (dbErr) {
        console.warn('[DOWNLOAD COUNTER] Không thể cập nhật luot_tai:', dbErr.message);
      }
    }

    // Tải file về
    const safeTitle = String(document.tieu_de || 'tai_lieu').replace(/[\\/:*?"<>|]/g, '_');
    const downloadFilename = `${safeTitle}${path.extname(localPath)}`;
    res.download(localPath, downloadFilename);
  } catch (err) {
    next(err);
  }
});

/**
 * 3. POST /api/documents/:id/view-increment
 * Xử lý đếm lượt xem server-side có chống spam 5 phút (UC11.4 / UC-D25)
 */
router.post('/:id/view-increment', async (req, res, next) => {
  try {
    const maTaiLieu = Number(req.params.id);
    if (!Number.isInteger(maTaiLieu) || maTaiLieu <= 0) {
      return res.status(400).json({ message: 'ma_tai_lieu không hợp lệ' });
    }

    // Thử giải mã Bearer token (nếu có) để chống spam theo đúng từng user
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.substring('Bearer '.length).trim();
        if (token) {
          req.firebaseToken = await firebaseAuth.verifyIdToken(token);
        }
      } catch (_) {
        // Bỏ qua token lỗi, fallback chống spam theo IP
      }
    }

    const viewerKey = extractViewerKey(req);
    const pool = await poolPromise;

    if (!shouldIncrementView(viewerKey, maTaiLieu)) {
      const current = await pool.request()
        .input('id', sql.Int, maTaiLieu)
        .query('SELECT luot_xem FROM TAI_LIEU WHERE ma_tai_lieu = @id AND da_xoa = 0');
      return res.json({
        message: 'Lượt xem đã được ghi nhận trong 5 phút gần đây',
        incremented: false,
        views: current.recordset[0]?.luot_xem || 0
      });
    }

    const result = await pool.request()
      .input('id', sql.Int, maTaiLieu)
      .query(`
        UPDATE TAI_LIEU
        SET luot_xem = luot_xem + 1
        OUTPUT INSERTED.luot_xem
        WHERE ma_tai_lieu = @id AND trang_thai = 'approved' AND da_xoa = 0;
      `);

    const newViewCount = result.recordset[0]?.luot_xem || 0;
    res.json({
      message: 'Đã tăng lượt xem',
      incremented: true,
      views: newViewCount
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 4. Helper cập nhật công thức tính điểm đánh giá trung bình của tài liệu
 * diem_tb = ROUND(AVG(so_sao), 1)
 */
async function recalculateDocumentRating(maTaiLieu) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('id', sql.Int, maTaiLieu)
    .query(`
      SELECT 
        COUNT(so_sao) AS so_luot,
        ROUND(CAST(AVG(CAST(so_sao AS FLOAT)) AS FLOAT), 1) AS diem_tb
      FROM DANH_GIA
      WHERE ma_tai_lieu = @id;

      UPDATE TAI_LIEU
      SET 
        diem_danh_gia_tb = COALESCE((
          SELECT ROUND(CAST(AVG(CAST(so_sao AS FLOAT)) AS FLOAT), 1)
          FROM DANH_GIA
          WHERE ma_tai_lieu = @id
        ), 0),
        so_luot_danh_gia = COALESCE((
          SELECT COUNT(so_sao)
          FROM DANH_GIA
          WHERE ma_tai_lieu = @id
        ), 0)
      OUTPUT INSERTED.diem_danh_gia_tb, INSERTED.so_luot_danh_gia
      WHERE ma_tai_lieu = @id;
    `);

  return result.recordsets[1]?.[0] || { diem_danh_gia_tb: 0, so_luot_danh_gia: 0 };
}

/**
 * POST /api/documents/:id/recalculate-rating
 * API trigger tính lại điểm trung bình nếu cần
 */
router.post(
  '/:id/recalculate-rating',
  requireFirebaseAuth,
  loadDbUser,
  async (req, res, next) => {
    try {
      const maTaiLieu = Number(req.params.id);
      const rating = await recalculateDocumentRating(maTaiLieu);
      res.json({
        message: 'Đã tính lại điểm đánh giá trung bình',
        rating
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = {
  router,
  recalculateDocumentRating,
  ensureEmailVerifiedConsistent
};