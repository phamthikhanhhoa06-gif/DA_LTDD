const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

const { sql, poolPromise } = require('../config/db');
const { auth: firebaseAuth } = require('../config/firebaseAdmin');

const {
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireVerifiedUser,
  requireAdmin,
  requireModeratorOrAdmin
} = require('../middlewares/auth');
const { generateDownloadSignedToken } = require('../utils/signedUrl');
const { shouldIncrementView, extractViewerKey } = require('../utils/viewTracker');

const router = express.Router();

/*
|--------------------------------------------------------------------------
| CẤU HÌNH FILE UPLOAD
|--------------------------------------------------------------------------
*/

const MAX_FILE_SIZE = 50 * 1024 * 1024;

const ALLOWED_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.txt',
  '.jpg',
  '.jpeg',
  '.png'
];

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'image/jpeg',
  'image/png'
];

/*
|--------------------------------------------------------------------------
| LOCAL STORAGE
|--------------------------------------------------------------------------
|
| File được lưu tại:
|
| backend/
| └── uploads/
|     └── documents/
|
*/

const uploadDirectory = path.resolve(
  __dirname,
  '../../uploads/documents'
);

// Chỉ tạo thư mục khi chưa tồn tại.
// Nếu thư mục đã tồn tại thì không gọi mkdirSync nữa.
if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, {
    recursive: true
  });
} else {
  const uploadDirectoryInfo = fs.statSync(uploadDirectory);

  if (!uploadDirectoryInfo.isDirectory()) {
    throw new Error(
      `Đường dẫn Local Storage không phải là thư mục: ${uploadDirectory}`
    );
  }
}

/*
|--------------------------------------------------------------------------
| MULTER - LƯU FILE TẠM VÀO LOCAL STORAGE
|--------------------------------------------------------------------------
*/

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (req, file, cb) => {
    const extension = path
      .extname(file.originalname)
      .toLowerCase();

    const randomName = crypto
      .randomBytes(16)
      .toString('hex');

    cb(
      null,
      `${Date.now()}-${randomName}${extension}`
    );
  }
});

const upload = multer({
  storage,

  limits: {
    fileSize: MAX_FILE_SIZE
  },

  fileFilter: (req, file, cb) => {
    const extension = path
      .extname(file.originalname)
      .toLowerCase();

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      return cb(
        new Error(
          `Định dạng file không được hỗ trợ. Chỉ chấp nhận: ${ALLOWED_EXTENSIONS.join(', ')}`
        )
      );
    }

    const FALLBACK_MIME_TYPES = [
      'application/octet-stream'
    ];

    if (
      !ALLOWED_MIME_TYPES.includes(file.mimetype) &&
      !FALLBACK_MIME_TYPES.includes(file.mimetype)
    ) {
      return cb(
        new Error(
          'MIME type của file không được hỗ trợ'
        )
      );
    }

    cb(null, true);
  }
});

/*
|--------------------------------------------------------------------------
| HELPER: GHI NHẬT KÝ KIỂM TOÁN
|--------------------------------------------------------------------------
*/

async function writeAuditLog({
  pool,
  userId,
  action,
  entityType,
  entityId,
  detail
}) {
  await pool.request()
    .input(
      'ma_nguoi_thuc_hien',
      sql.Int,
      userId
    )
    .input(
      'hanh_dong',
      sql.VarChar(100),
      action
    )
    .input(
      'loai_thuc_the',
      sql.VarChar(50),
      entityType
    )
    .input(
      'ma_thuc_the',
      sql.Int,
      entityId
    )
    .input(
      'chi_tiet',
      sql.NVarChar(sql.MAX),
      detail
    )
    .query(`
      INSERT INTO NHAT_KY_KIEM_TOAN (
        ma_nguoi_thuc_hien,
        hanh_dong,
        loai_thuc_the,
        ma_thuc_the,
        chi_tiet,
        ngay_tao
      )
      VALUES (
        @ma_nguoi_thuc_hien,
        @hanh_dong,
        @loai_thuc_the,
        @ma_thuc_the,
        @chi_tiet,
        SYSUTCDATETIME()
      )
    `);
}

/*
|--------------------------------------------------------------------------
| HELPER: GỬI THÔNG BÁO
|--------------------------------------------------------------------------
*/

async function createDocumentNotification({
  pool,
  userId,
  type,
  title,
  content,
  documentId
}) {
  await pool.request()
    .input(
      'ma_nguoi_dung',
      sql.Int,
      userId
    )
    .input(
      'loai_thong_bao',
      sql.VarChar(50),
      type
    )
    .input(
      'tieu_de',
      sql.NVarChar(255),
      title
    )
    .input(
      'noi_dung',
      sql.NVarChar(sql.MAX),
      content
    )
    .input(
      'loai_tham_chieu',
      sql.VarChar(50),
      'tai_lieu'
    )
    .input(
      'ma_tham_chieu',
      sql.Int,
      documentId
    )
    .query(`
      INSERT INTO THONG_BAO (
        ma_nguoi_dung,
        loai_thong_bao,
        tieu_de,
        noi_dung,
        loai_tham_chieu,
        ma_tham_chieu,
        da_doc,
        ngay_tao
      )
      VALUES (
        @ma_nguoi_dung,
        @loai_thong_bao,
        @tieu_de,
        @noi_dung,
        @loai_tham_chieu,
        @ma_tham_chieu,
        0,
        SYSUTCDATETIME()
      )
    `);
}

/*
|--------------------------------------------------------------------------
| HELPER: TÍNH CHECKSUM SHA-256
|--------------------------------------------------------------------------
*/

function calculateChecksum(buffer) {
  return crypto
    .createHash('sha256')
    .update(buffer)
    .digest('hex');
}

/*
|--------------------------------------------------------------------------
| HELPER: ĐỌC FILE LOCAL
|--------------------------------------------------------------------------
*/

function getLocalFilePath(linkFile) {
  if (!linkFile) {
    return null;
  }

  // link_file có dạng:
  // /uploads/documents/abc.pdf

  const relativePath = String(linkFile)
    .replace(/^[/\\]+/, '')
    .replace(/\//g, path.sep);

  const filePath = path.resolve(
    process.cwd(),
    relativePath
  );

  const allowedRoot = path.resolve(
    uploadDirectory
  );

  /*
  |--------------------------------------------------------------------------
  | CHỐNG PATH TRAVERSAL
  |--------------------------------------------------------------------------
  */

  if (
    filePath !== allowedRoot &&
    !filePath.startsWith(
      allowedRoot + path.sep
    )
  ) {
    return null;
  }

  return filePath;
}

/*
|--------------------------------------------------------------------------
| POST /api/documents/upload
|--------------------------------------------------------------------------
*/

router.post(
  '/upload',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireVerifiedUser,
  upload.single('file'),

  async (req, res, next) => {
    let localFilePath = null;
    let finalFilePath = null;

    try {
      if (!req.file) {
        return res.status(400).json({
          message:
            'Vui lòng chọn file tài liệu'
        });
      }

      const {
        tieu_de,
        mo_ta,
        ma_mon_hoc,
        ma_loai_tai_lieu,
        nam_hoc,
        ten_giang_vien,
        dang_an_danh
      } = req.body;

      if (
        !tieu_de ||
        !String(tieu_de).trim()
      ) {
        return res.status(400).json({
          message:
            'Tiêu đề tài liệu không được để trống'
        });
      }

      const file = req.file;

      /*
      |--------------------------------------------------------------------------
      | FILE ĐÃ ĐƯỢC MULTER LƯU LOCAL
      |--------------------------------------------------------------------------
      */

      localFilePath = file.path;

      /*
      |--------------------------------------------------------------------------
      | ĐỌC FILE ĐỂ TÍNH SHA-256
      |--------------------------------------------------------------------------
      */

      const fileBuffer =
        await fs.promises.readFile(
          localFilePath
        );

      const checksum =
        calculateChecksum(fileBuffer);

      const pool =
        await poolPromise;

      /*
      |--------------------------------------------------------------------------
      | KIỂM TRA FILE TRÙNG
      |--------------------------------------------------------------------------
      */

      const duplicateResult =
        await pool.request()
          .input(
            'checksum',
            sql.VarChar(128),
            checksum
          )
          .query(`
            SELECT TOP 1
              ma_tai_lieu,
              tieu_de,
              trang_thai,
              da_xoa
            FROM TAI_LIEU
            WHERE ma_kiem_tra = @checksum
          `);

      if (
        duplicateResult.recordset.length > 0
      ) {
        const duplicate =
          duplicateResult.recordset[0];

        /*
        |--------------------------------------------------------------------------
        | XÓA FILE TẠM VÌ FILE ĐÃ TỒN TẠI
        |--------------------------------------------------------------------------
        */

        try {
          await fs.promises.unlink(
            localFilePath
          );
        } catch (deleteError) {
          console.error(
            '[DUPLICATE FILE CLEANUP ERROR]',
            deleteError
          );
        }

        localFilePath = null;

        return res.status(409).json({
          message:
            'File này đã tồn tại trong hệ thống',

          ma_tai_lieu:
            duplicate.ma_tai_lieu,

          tieu_de:
            duplicate.tieu_de,

          trang_thai:
            duplicate.trang_thai
        });
      }

      /*
      |--------------------------------------------------------------------------
      | ĐẶT TÊN FILE CHÍNH THỨC
      |--------------------------------------------------------------------------
      |
      | Ví dụ:
      | abc123...def.pdf
      |
      | Dùng checksum làm tên file để:
      | - Không trùng tên
      | - Dễ kiểm tra
      | - Không phụ thuộc tên file gốc
      |--------------------------------------------------------------------------
      */

      const extension = path
        .extname(file.originalname)
        .toLowerCase();

      const finalFileName =
        `${checksum}${extension}`;

      finalFilePath =
        path.join(
          uploadDirectory,
          finalFileName
        );

      /*
      |--------------------------------------------------------------------------
      | ĐỔI TÊN FILE TẠM → FILE CHÍNH THỨC
      |--------------------------------------------------------------------------
      */

      await fs.promises.rename(
        localFilePath,
        finalFilePath
      );

      localFilePath = null;

      /*
      |--------------------------------------------------------------------------
      | LINK FILE LƯU DATABASE
      |--------------------------------------------------------------------------
      */

      const linkFile =
        `/uploads/documents/${finalFileName}`;

      /*
      |--------------------------------------------------------------------------
      | LƯU DATABASE
      |--------------------------------------------------------------------------
      */

      const insertResult =
        await pool.request()
          .input(
            'ma_nguoi_dang',
            sql.Int,
            req.currentUser.ma_nguoi_dung
          )
          .input(
            'ma_mon_hoc',
            sql.Int,
            ma_mon_hoc
              ? Number(ma_mon_hoc)
              : null
          )
          .input(
            'ma_loai_tai_lieu',
            sql.Int,
            ma_loai_tai_lieu
              ? Number(ma_loai_tai_lieu)
              : null
          )
          .input(
            'tieu_de',
            sql.NVarChar(500),
            String(tieu_de).trim()
          )
          .input(
            'mo_ta',
            sql.NVarChar(sql.MAX),
            mo_ta
              ? String(mo_ta)
              : null
          )
          .input(
            'nam_hoc',
            sql.VarChar(20),
            nam_hoc
              ? String(nam_hoc)
              : null
          )
          .input(
            'ten_giang_vien',
            sql.NVarChar(255),
            ten_giang_vien
              ? String(ten_giang_vien)
              : null
          )
          .input(
            'link_file',
            sql.NVarChar(1000),
            linkFile
          )
          .input(
            'dinh_dang_file',
            sql.VarChar(20),
            extension.replace('.', '')
          )
          .input(
            'dung_luong',
            sql.BigInt,
            file.size
          )
          .input(
            'ma_kiem_tra',
            sql.VarChar(128),
            checksum
          )
          .input(
            'dang_an_danh',
            sql.Bit,
            String(dang_an_danh) === 'true' ||
            String(dang_an_danh) === '1'
              ? 1
              : 0
          )
          .query(`
            INSERT INTO TAI_LIEU (
              ma_nguoi_dang,
              ma_mon_hoc,
              ma_loai_tai_lieu,
              tieu_de,
              mo_ta,
              nam_hoc,
              ten_giang_vien,
              link_file,
              dinh_dang_file,
              dung_luong,
              ma_kiem_tra,
              dang_an_danh,
              trang_thai
            )
            OUTPUT INSERTED.*
            VALUES (
              @ma_nguoi_dang,
              @ma_mon_hoc,
              @ma_loai_tai_lieu,
              @tieu_de,
              @mo_ta,
              @nam_hoc,
              @ten_giang_vien,
              @link_file,
              @dinh_dang_file,
              @dung_luong,
              @ma_kiem_tra,
              @dang_an_danh,
              'pending'
            )
          `);

      const document =
        insertResult.recordset[0];

      // Gửi thông báo cho Admin & Moderator có tài liệu mới chờ kiểm duyệt
      try {
        const modsResult = await pool.request().query(`
          SELECT ma_nguoi_dung
          FROM NGUOI_DUNG
          WHERE vai_tro IN ('admin', 'moderator')
            AND trang_thai_tai_khoan = 'active'
        `);
        const uploaderName =
          String(dang_an_danh) === 'true' || String(dang_an_danh) === '1'
            ? 'Người dùng ẩn danh'
            : (req.currentUser.ho_ten || req.currentUser.email || 'Sinh viên');

        for (const mod of modsResult.recordset || []) {
          if (mod.ma_nguoi_dung !== req.currentUser.ma_nguoi_dung) {
            await createDocumentNotification({
              pool,
              userId: mod.ma_nguoi_dung,
              type: 'new_document_pending',
              title: 'Tài liệu mới chờ kiểm duyệt',
              content: `${uploaderName} vừa đăng tải "${document.tieu_de}" và đang chờ kiểm duyệt.`,
              documentId: document.ma_tai_lieu
            });
          }
        }
      } catch (notifErr) {
        console.warn('[UPLOAD] Không gửi được thông báo cho kiểm duyệt viên:', notifErr.message);
      }

      /*
      |--------------------------------------------------------------------------
      | TẠO URL DOWNLOAD THEO HOST REQUEST
      |--------------------------------------------------------------------------
      |
      | Android Emulator:
      | http://10.0.2.2:3000/uploads/...
      |
      | Web:
      | http://localhost:3000/uploads/...
      |--------------------------------------------------------------------------
      */

      const baseUrl =
        `${req.protocol}://${req.get('host')}`;

      const downloadUrl =
        `${baseUrl}${linkFile}`;

      return res.status(201).json({
        message:
          'Đăng tải tài liệu thành công. Tài liệu đang chờ kiểm duyệt.',

        document,

        download_url:
          downloadUrl
      });

    } catch (err) {

      /*
      |--------------------------------------------------------------------------
      | CLEANUP FILE NẾU DATABASE INSERT THẤT BẠI
      |--------------------------------------------------------------------------
      */

      if (localFilePath) {
        try {
          await fs.promises.unlink(
            localFilePath
          );
        } catch (deleteError) {
          console.error(
            '[UPLOAD TEMP CLEANUP ERROR]',
            deleteError
          );
        }
      }

      if (finalFilePath) {
        try {
          await fs.promises.unlink(
            finalFilePath
          );
        } catch (deleteError) {
          console.error(
            '[UPLOAD FINAL CLEANUP ERROR]',
            deleteError
          );
        }
      }

      next(err);
    }
  }
);

/*
|--------------------------------------------------------------------------
| GET /api/documents/mine
|--------------------------------------------------------------------------
*/

router.get(
  '/mine',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireVerifiedUser,

  async (req, res, next) => {
    try {
      const pool =
        await poolPromise;

      const result =
        await pool.request()
          .input(
            'ma_nguoi_dang',
            sql.Int,
            req.currentUser.ma_nguoi_dung
          )
          .query(`
            SELECT
              tl.*,
              mh.ten_mon AS ten_mon_hoc,
              ltt.ten_loai
            FROM TAI_LIEU tl
            LEFT JOIN MON_HOC mh
              ON tl.ma_mon_hoc =
                 mh.ma_mon_hoc
            LEFT JOIN LOAI_TAI_LIEU ltt
              ON tl.ma_loai_tai_lieu =
                 ltt.ma_loai
            WHERE
              tl.ma_nguoi_dang =
                @ma_nguoi_dang
              AND tl.da_xoa = 0
            ORDER BY
              tl.ngay_tao DESC
          `);

      res.json({
        items:
          result.recordset
      });

    } catch (err) {
      next(err);
    }
  }
);

/*
|--------------------------------------------------------------------------
| GET /api/documents/admin/pending
|--------------------------------------------------------------------------
*/

router.get(
  '/admin/pending',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireModeratorOrAdmin,

  async (req, res, next) => {
    try {
      const pool =
        await poolPromise;

      const result =
        await pool.request()
          .query(`
            SELECT
              tl.*,
              nd.ho_ten AS ten_nguoi_dang,
              nd.email,
              mh.ten_mon AS ten_mon_hoc,
              ltt.ten_loai
            FROM TAI_LIEU tl
            INNER JOIN NGUOI_DUNG nd
              ON tl.ma_nguoi_dang =
                 nd.ma_nguoi_dung
            LEFT JOIN MON_HOC mh
              ON tl.ma_mon_hoc =
                 mh.ma_mon_hoc
            LEFT JOIN LOAI_TAI_LIEU ltt
              ON tl.ma_loai_tai_lieu =
                 ltt.ma_loai
            WHERE
              tl.trang_thai =
                'pending'
              AND tl.da_xoa = 0
            ORDER BY
              tl.ngay_tao ASC
          `);

      res.json({
        items:
          result.recordset
      });

    } catch (err) {
      next(err);
    }
  }
);

/*
|--------------------------------------------------------------------------
| GET /api/documents/admin/all
|--------------------------------------------------------------------------
*/

router.get(
  '/admin/all',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireAdmin,

  async (req, res, next) => {
    try {
      const pool =
        await poolPromise;

      const result =
        await pool.request()
          .query(`
            SELECT
              tl.*,
              nd.ho_ten AS ten_nguoi_dang,
              nd.email,
              mh.ten_mon AS ten_mon_hoc,
              ltt.ten_loai
            FROM TAI_LIEU tl
            INNER JOIN NGUOI_DUNG nd
              ON tl.ma_nguoi_dang =
                 nd.ma_nguoi_dung
            LEFT JOIN MON_HOC mh
              ON tl.ma_mon_hoc =
                 mh.ma_mon_hoc
            LEFT JOIN LOAI_TAI_LIEU ltt
              ON tl.ma_loai_tai_lieu =
                 ltt.ma_loai
            ORDER BY
              tl.ngay_tao DESC
          `);

      res.json({
        items:
          result.recordset
      });

    } catch (err) {
      next(err);
    }
  }
);

/*
|--------------------------------------------------------------------------
| GET /api/documents/:id/preview
|--------------------------------------------------------------------------
| Preview PDF.
|
| Người dùng thường:
|   chỉ xem được tài liệu approved.
|
| Moderator/Admin:
|   có thể xem cả pending để kiểm duyệt.
|--------------------------------------------------------------------------
*/

router.get(
  '/:id/preview',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireVerifiedUser,

  async (req, res, next) => {
    try {
      const maTaiLieu =
        Number(req.params.id);

      if (
        !Number.isInteger(maTaiLieu) ||
        maTaiLieu <= 0
      ) {
        return res.status(400).json({
          message:
            'Mã tài liệu không hợp lệ'
        });
      }

      const pool =
        await poolPromise;

      const result =
        await pool.request()
          .input(
            'id',
            sql.Int,
            maTaiLieu
          )
          .query(`
            SELECT
              ma_tai_lieu,
              tieu_de,
              link_file,
              dinh_dang_file,
              trang_thai,
              da_xoa
            FROM TAI_LIEU
            WHERE
              ma_tai_lieu = @id
          `);

      const document =
        result.recordset[0];

      if (
        !document ||
        document.da_xoa
      ) {
        return res.status(404).json({
          message:
            'Không tìm thấy tài liệu'
        });
      }

      const isModerator =
        req.currentUser.vai_tro ===
          'moderator' ||
        req.currentUser.vai_tro ===
          'admin';

      if (
        document.trang_thai !==
          'approved' &&
        !isModerator
      ) {
        return res.status(403).json({
          message:
            'Tài liệu chưa được duyệt nên chưa thể xem trước'
        });
      }

      const format =
        String(
          document.dinh_dang_file || ''
        ).toLowerCase();

      if (format !== 'pdf') {
        return res.status(400).json({
          message:
            'Chức năng xem trước hiện chỉ hỗ trợ file PDF'
        });
      }

      if (!document.link_file) {
        return res.status(404).json({
          message:
            'File tài liệu không tồn tại'
        });
      }

      const localFilePath =
        getLocalFilePath(
          document.link_file
        );

      if (!localFilePath) {
        return res.status(400).json({
          message:
            'Đường dẫn file không hợp lệ'
        });
      }

      try {
        await fs.promises.access(
          localFilePath,
          fs.constants.R_OK
        );
      } catch {
        return res.status(404).json({
          message:
            'Không tìm thấy file trên Local Storage'
        });
      }

      res.setHeader(
        'Content-Type',
        'application/pdf'
      );

      res.setHeader(
        'Content-Disposition',
        'inline'
      );

      fs.createReadStream(
        localFilePath
      )
        .on('error', (err) => {
          console.error(
            '[DOCUMENT PREVIEW STREAM]',
            err
          );

          if (!res.headersSent) {
            res.status(500).json({
              message:
                'Không thể đọc file PDF'
            });
          } else {
            res.end();
          }
        })
        .pipe(res);

    } catch (err) {
      next(err);
    }
  }
);

/*
|--------------------------------------------------------------------------
| GET /api/documents/:id/download
|--------------------------------------------------------------------------
| Local Storage không cần Firebase Signed URL.
|
| API trả về URL trực tiếp tới file local.
|--------------------------------------------------------------------------
*/

router.get(
  '/:id/download',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireVerifiedUser,

  async (req, res, next) => {
    try {
      const maTaiLieu =
        Number(req.params.id);

      if (
        !Number.isInteger(maTaiLieu) ||
        maTaiLieu <= 0
      ) {
        return res.status(400).json({
          message:
            'Mã tài liệu không hợp lệ'
        });
      }

      const pool =
        await poolPromise;

      const result =
        await pool.request()
          .input(
            'id',
            sql.Int,
            maTaiLieu
          )
          .query(`
            SELECT
              ma_tai_lieu,
              tieu_de,
              link_file,
              dinh_dang_file,
              dung_luong,
              trang_thai,
              da_xoa
            FROM TAI_LIEU
            WHERE
              ma_tai_lieu = @id
          `);

      const document =
        result.recordset[0];

      if (
        !document ||
        document.da_xoa
      ) {
        return res.status(404).json({
          message:
            'Không tìm thấy tài liệu'
        });
      }

      if (
        document.trang_thai !==
        'approved'
      ) {
        return res.status(403).json({
          message:
            'Tài liệu chưa được duyệt nên chưa thể tải xuống'
        });
      }

      if (!document.link_file) {
        return res.status(404).json({
          message:
            'File tài liệu không tồn tại'
        });
      }

      const localFilePath =
        getLocalFilePath(
          document.link_file
        );

      if (!localFilePath) {
        return res.status(400).json({
          message:
            'Đường dẫn file không hợp lệ'
        });
      }

      try {
        await fs.promises.access(
          localFilePath,
          fs.constants.R_OK
        );
      } catch {
        return res.status(404).json({
          message:
            'Không tìm thấy file trên Local Storage'
        });
      }

      const baseUrl =
        `${req.protocol}://${req.get('host')}`;

      // Tạo Signed URL có thời hạn 5 phút (UC11.1 / UC-D23)
      // autoCount = false vì app Flutter gọi POST /download-complete sau khi tải & lưu thành công (Sequence Download)
      const { token, expiresAt, expiresInSeconds } = generateDownloadSignedToken(
        maTaiLieu,
        req.currentUser.ma_nguoi_dung,
        { autoCount: false }
      );

      const downloadUrl =
        `${baseUrl}/api/documents/${maTaiLieu}/download-file?token=${encodeURIComponent(token)}`;

      return res.json({
        message:
          'Tạo link tải bảo mật (hết hạn sau 5 phút) thành công',

        download_url:
          downloadUrl,

        signed_download_url:
          downloadUrl,

        token,

        expires_at:
          expiresAt,

        expires_in_seconds:
          expiresInSeconds
      });

    } catch (err) {
      next(err);
    }
  }
);

/*
|--------------------------------------------------------------------------
| POST /api/documents/:id/download-complete
|--------------------------------------------------------------------------
*/

router.post(
  '/:id/download-complete',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireVerifiedUser,

  async (req, res, next) => {
    try {
      const maTaiLieu =
        Number(req.params.id);

      if (
        !Number.isInteger(maTaiLieu) ||
        maTaiLieu <= 0
      ) {
        return res.status(400).json({
          message:
            'Mã tài liệu không hợp lệ'
        });
      }

      const pool =
        await poolPromise;

      const findResult =
        await pool.request()
          .input(
            'id',
            sql.Int,
            maTaiLieu
          )
          .query(`
            SELECT
              ma_tai_lieu,
              tieu_de,
              trang_thai,
              da_xoa
            FROM TAI_LIEU
            WHERE
              ma_tai_lieu = @id
          `);

      const document =
        findResult.recordset[0];

      if (
        !document ||
        document.da_xoa
      ) {
        return res.status(404).json({
          message:
            'Không tìm thấy tài liệu'
        });
      }

      if (
        document.trang_thai !==
        'approved'
      ) {
        return res.status(403).json({
          message:
            'Tài liệu chưa được duyệt nên không thể ghi nhận lượt tải'
        });
      }

      const transaction =
        new sql.Transaction(pool);

      try {
        await transaction.begin();

        const updateRequest =
          new sql.Request(
            transaction
          );

        const updateResult =
          await updateRequest
            .input(
              'id',
              sql.Int,
              maTaiLieu
            )
            .query(`
              UPDATE TAI_LIEU
              SET
                luot_tai =
                  luot_tai + 1,
                ngay_cap_nhat =
                  SYSUTCDATETIME()
              OUTPUT
                INSERTED.ma_tai_lieu,
                INSERTED.luot_tai
              WHERE
                ma_tai_lieu = @id
                AND trang_thai =
                  'approved'
                AND da_xoa = 0
            `);

        if (
          !updateResult.recordset[0]
        ) {
          throw new Error(
            'Không thể cập nhật lượt tải tài liệu'
          );
        }

        const newDownloadCount =
          updateResult
            .recordset[0]
            .luot_tai;

        const historyRequest =
          new sql.Request(
            transaction
          );

        await historyRequest
          .input(
            'ma_nguoi_dung',
            sql.Int,
            req.currentUser.ma_nguoi_dung
          )
          .input(
            'ma_tai_lieu',
            sql.Int,
            maTaiLieu
          )
          .query(`
            INSERT INTO LICH_SU_TAI (
              ma_nguoi_dung,
              ma_tai_lieu,
              ngay_tai
            )
            VALUES (
              @ma_nguoi_dung,
              @ma_tai_lieu,
              SYSUTCDATETIME()
            )
          `);

        await transaction.commit();

        return res.json({
          message:
            'Đã ghi nhận tải tài liệu thành công',

          ma_tai_lieu:
            maTaiLieu,

          luot_tai:
            newDownloadCount
        });

      } catch (transactionError) {

        try {
          await transaction.rollback();
        } catch (rollbackError) {
          console.error(
            '[DOWNLOAD TRANSACTION ROLLBACK]',
            rollbackError
          );
        }

        throw transactionError;
      }

    } catch (err) {
      next(err);
    }
  }
);

/*
|--------------------------------------------------------------------------
| GET /api/documents/:id
|--------------------------------------------------------------------------
*/

router.get(
  '/:id',

  async (req, res, next) => {
    try {
      const maTaiLieu =
        Number(req.params.id);

      if (
        !Number.isInteger(maTaiLieu) ||
        maTaiLieu <= 0
      ) {
        return res.status(400).json({
          message:
            'Mã tài liệu không hợp lệ'
        });
      }

      const pool =
        await poolPromise;

      const result =
        await pool.request()
          .input(
            'id',
            sql.Int,
            maTaiLieu
          )
          .query(`
            SELECT
              tl.*,

              CASE
                WHEN tl.dang_an_danh = 1
                  THEN N'Người dùng ẩn danh'
                ELSE nd.ho_ten
              END AS ten_nguoi_dang,

              mh.ten_mon AS ten_mon_hoc,
              ltt.ten_loai

            FROM TAI_LIEU tl

            INNER JOIN NGUOI_DUNG nd
              ON tl.ma_nguoi_dang =
                 nd.ma_nguoi_dung

            LEFT JOIN MON_HOC mh
              ON tl.ma_mon_hoc =
                 mh.ma_mon_hoc

            LEFT JOIN LOAI_TAI_LIEU ltt
              ON tl.ma_loai_tai_lieu =
                 ltt.ma_loai

            WHERE
              tl.ma_tai_lieu = @id
              AND tl.da_xoa = 0
          `);

      const document =
        result.recordset[0];

      if (!document) {
        return res.status(404).json({
          message:
            'Không tìm thấy tài liệu'
        });
      }

      // Chống spam lượt xem trong vòng 5 phút cho cùng một người dùng / IP (UC11.4 / UC-D25)
      const authHeader = req.headers.authorization || '';
      if (authHeader.startsWith('Bearer ')) {
        try {
          const idToken = authHeader.substring('Bearer '.length).trim();
          if (idToken) {
            req.firebaseToken = await firebaseAuth.verifyIdToken(idToken);
          }
        } catch (_) {
          // Khách hoặc token hết hạn -> fallback theo IP
        }
      }

      const viewerKey = extractViewerKey(req);
      if (document.trang_thai === 'approved' && shouldIncrementView(viewerKey, maTaiLieu)) {
        await pool.request()
          .input(
            'id',
            sql.Int,
            maTaiLieu
          )
          .query(`
            UPDATE TAI_LIEU
            SET
              luot_xem =
                luot_xem + 1,
              ngay_cap_nhat =
                SYSUTCDATETIME()
            WHERE
              ma_tai_lieu = @id
              AND trang_thai = 'approved'
              AND da_xoa = 0
          `);

        document.luot_xem =
          Number(
            document.luot_xem || 0
          ) + 1;
      }

      return res.json({
        document
      });

    } catch (err) {
      next(err);
    }
  }
);

/*
|--------------------------------------------------------------------------
| APPROVE
|--------------------------------------------------------------------------
*/

router.post(
  '/admin/:id/approve',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireModeratorOrAdmin,

  async (req, res, next) => {
    try {
      const maTaiLieu =
        Number(req.params.id);

      if (
        !Number.isInteger(maTaiLieu) ||
        maTaiLieu <= 0
      ) {
        return res.status(400).json({
          message:
            'Mã tài liệu không hợp lệ'
        });
      }

      const pool =
        await poolPromise;

      const findResult =
        await pool.request()
          .input(
            'id',
            sql.Int,
            maTaiLieu
          )
          .query(`
            SELECT
              tl.*,
              nd.ho_ten AS ten_nguoi_dang
            FROM TAI_LIEU tl
            INNER JOIN NGUOI_DUNG nd
              ON tl.ma_nguoi_dang =
                 nd.ma_nguoi_dung
            WHERE
              tl.ma_tai_lieu = @id
              AND tl.da_xoa = 0
          `);

      const document =
        findResult.recordset[0];

      if (!document) {
        return res.status(404).json({
          message:
            'Không tìm thấy tài liệu'
        });
      }

      if (
        document.trang_thai !==
        'pending'
      ) {
        return res.status(400).json({
          message:
            'Tài liệu không ở trạng thái chờ duyệt'
        });
      }

      const transaction =
        new sql.Transaction(pool);

      try {
        await transaction.begin();

        const updateRequest =
          new sql.Request(
            transaction
          );

        const updateResult =
          await updateRequest
            .input(
              'id',
              sql.Int,
              maTaiLieu
            )
            .query(`
              UPDATE TAI_LIEU
              SET
                trang_thai =
                  'approved',
                ngay_cap_nhat =
                  SYSUTCDATETIME()
              OUTPUT INSERTED.*
              WHERE
                ma_tai_lieu = @id
                AND trang_thai =
                  'pending'
                AND da_xoa = 0
            `);

        if (
          !updateResult.recordset[0]
        ) {
          throw new Error(
            'Tài liệu không còn ở trạng thái chờ duyệt'
          );
        }

        const moderationRequest =
          new sql.Request(
            transaction
          );

        await moderationRequest
          .input(
            'ma_tai_lieu',
            sql.Int,
            maTaiLieu
          )
          .input(
            'ma_nguoi_duyet',
            sql.Int,
            req.currentUser.ma_nguoi_dung
          )
          .input(
            'hanh_dong',
            sql.VarChar(20),
            'approved'
          )
          .input(
            'ly_do',
            sql.NVarChar(sql.MAX),
            null
          )
          .query(`
            INSERT INTO KIEM_DUYET (
              ma_tai_lieu,
              ma_nguoi_duyet,
              hanh_dong,
              ly_do
            )
            VALUES (
              @ma_tai_lieu,
              @ma_nguoi_duyet,
              @hanh_dong,
              @ly_do
            )
          `);

        const auditRequest =
          new sql.Request(
            transaction
          );

        await auditRequest
          .input(
            'ma_nguoi_thuc_hien',
            sql.Int,
            req.currentUser.ma_nguoi_dung
          )
          .input(
            'hanh_dong',
            sql.VarChar(100),
            'APPROVE_DOCUMENT'
          )
          .input(
            'loai_thuc_the',
            sql.VarChar(50),
            'tai_lieu'
          )
          .input(
            'ma_thuc_the',
            sql.Int,
            maTaiLieu
          )
          .input(
            'chi_tiet',
            sql.NVarChar(sql.MAX),
            `Duyệt tài liệu "${document.tieu_de}"`
          )
          .query(`
            INSERT INTO NHAT_KY_KIEM_TOAN (
              ma_nguoi_thuc_hien,
              hanh_dong,
              loai_thuc_the,
              ma_thuc_the,
              chi_tiet,
              ngay_tao
            )
            VALUES (
              @ma_nguoi_thuc_hien,
              @hanh_dong,
              @loai_thuc_the,
              @ma_thuc_the,
              @chi_tiet,
              SYSUTCDATETIME()
            )
          `);

        const notificationRequest =
          new sql.Request(
            transaction
          );

        await notificationRequest
          .input(
            'ma_nguoi_dung',
            sql.Int,
            document.ma_nguoi_dang
          )
          .input(
            'loai_thong_bao',
            sql.VarChar(50),
            'document_approved'
          )
          .input(
            'tieu_de',
            sql.NVarChar(255),
            'Tài liệu đã được duyệt'
          )
          .input(
            'noi_dung',
            sql.NVarChar(sql.MAX),
            `Tài liệu "${document.tieu_de}" đã được duyệt và hiện đã có thể sử dụng.`
          )
          .input(
            'loai_tham_chieu',
            sql.VarChar(50),
            'tai_lieu'
          )
          .input(
            'ma_tham_chieu',
            sql.Int,
            maTaiLieu
          )
          .query(`
            INSERT INTO THONG_BAO (
              ma_nguoi_dung,
              loai_thong_bao,
              tieu_de,
              noi_dung,
              loai_tham_chieu,
              ma_tham_chieu,
              da_doc,
              ngay_tao
            )
            VALUES (
              @ma_nguoi_dung,
              @loai_thong_bao,
              @tieu_de,
              @noi_dung,
              @loai_tham_chieu,
              @ma_tham_chieu,
              0,
              SYSUTCDATETIME()
            )
          `);

        await transaction.commit();

        return res.json({
          message:
            'Đã duyệt tài liệu',

          document:
            updateResult.recordset[0]
        });

      } catch (transactionError) {

        try {
          await transaction.rollback();
        } catch (rollbackError) {
          console.error(
            '[APPROVE ROLLBACK]',
            rollbackError
          );
        }

        throw transactionError;
      }

    } catch (err) {
      next(err);
    }
  }
);

/*
|--------------------------------------------------------------------------
| REJECT
|--------------------------------------------------------------------------
*/

router.post(
  '/admin/:id/reject',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireModeratorOrAdmin,

  async (req, res, next) => {
    try {
      const maTaiLieu =
        Number(req.params.id);

      const lyDo =
        String(
          req.body.ly_do || ''
        ).trim();

      if (
        !Number.isInteger(maTaiLieu) ||
        maTaiLieu <= 0
      ) {
        return res.status(400).json({
          message:
            'Mã tài liệu không hợp lệ'
        });
      }

      if (!lyDo) {
        return res.status(400).json({
          message:
            'Bắt buộc phải nhập lý do từ chối tài liệu'
        });
      }

      const pool =
        await poolPromise;

      const findResult =
        await pool.request()
          .input(
            'id',
            sql.Int,
            maTaiLieu
          )
          .query(`
            SELECT
              tl.*,
              nd.ho_ten AS ten_nguoi_dang
            FROM TAI_LIEU tl
            INNER JOIN NGUOI_DUNG nd
              ON tl.ma_nguoi_dang =
                 nd.ma_nguoi_dung
            WHERE
              tl.ma_tai_lieu = @id
              AND tl.da_xoa = 0
          `);

      const document =
        findResult.recordset[0];

      if (!document) {
        return res.status(404).json({
          message:
            'Không tìm thấy tài liệu'
        });
      }

      if (
        document.trang_thai !==
        'pending'
      ) {
        return res.status(400).json({
          message:
            'Tài liệu không ở trạng thái chờ duyệt'
        });
      }

      const transaction =
        new sql.Transaction(pool);

      try {
        await transaction.begin();

        const updateRequest =
          new sql.Request(
            transaction
          );

        const updateResult =
          await updateRequest
            .input(
              'id',
              sql.Int,
              maTaiLieu
            )
            .query(`
              UPDATE TAI_LIEU
              SET
                trang_thai =
                  'rejected',
                ngay_cap_nhat =
                  SYSUTCDATETIME()
              OUTPUT INSERTED.*
              WHERE
                ma_tai_lieu = @id
                AND trang_thai =
                  'pending'
                AND da_xoa = 0
            `);

        if (
          !updateResult.recordset[0]
        ) {
          throw new Error(
            'Tài liệu không còn ở trạng thái chờ duyệt'
          );
        }

        const moderationRequest =
          new sql.Request(
            transaction
          );

        await moderationRequest
          .input(
            'ma_tai_lieu',
            sql.Int,
            maTaiLieu
          )
          .input(
            'ma_nguoi_duyet',
            sql.Int,
            req.currentUser.ma_nguoi_dung
          )
          .input(
            'hanh_dong',
            sql.VarChar(20),
            'rejected'
          )
          .input(
            'ly_do',
            sql.NVarChar(sql.MAX),
            lyDo
          )
          .query(`
            INSERT INTO KIEM_DUYET (
              ma_tai_lieu,
              ma_nguoi_duyet,
              hanh_dong,
              ly_do
            )
            VALUES (
              @ma_tai_lieu,
              @ma_nguoi_duyet,
              @hanh_dong,
              @ly_do
            )
          `);

        const auditRequest =
          new sql.Request(
            transaction
          );

        await auditRequest
          .input(
            'ma_nguoi_thuc_hien',
            sql.Int,
            req.currentUser.ma_nguoi_dung
          )
          .input(
            'hanh_dong',
            sql.VarChar(100),
            'REJECT_DOCUMENT'
          )
          .input(
            'loai_thuc_the',
            sql.VarChar(50),
            'tai_lieu'
          )
          .input(
            'ma_thuc_the',
            sql.Int,
            maTaiLieu
          )
          .input(
            'chi_tiet',
            sql.NVarChar(sql.MAX),
            `Từ chối tài liệu "${document.tieu_de}". Lý do: ${lyDo}`
          )
          .query(`
            INSERT INTO NHAT_KY_KIEM_TOAN (
              ma_nguoi_thuc_hien,
              hanh_dong,
              loai_thuc_the,
              ma_thuc_the,
              chi_tiet,
              ngay_tao
            )
            VALUES (
              @ma_nguoi_thuc_hien,
              @hanh_dong,
              @loai_thuc_the,
              @ma_thuc_the,
              @chi_tiet,
              SYSUTCDATETIME()
            )
          `);

        const notificationRequest =
          new sql.Request(
            transaction
          );

        await notificationRequest
          .input(
            'ma_nguoi_dung',
            sql.Int,
            document.ma_nguoi_dang
          )
          .input(
            'loai_thong_bao',
            sql.VarChar(50),
            'document_rejected'
          )
          .input(
            'tieu_de',
            sql.NVarChar(255),
            'Tài liệu bị từ chối'
          )
          .input(
            'noi_dung',
            sql.NVarChar(sql.MAX),
            `Tài liệu "${document.tieu_de}" bị từ chối. Lý do: ${lyDo}`
          )
          .input(
            'loai_tham_chieu',
            sql.VarChar(50),
            'tai_lieu'
          )
          .input(
            'ma_tham_chieu',
            sql.Int,
            maTaiLieu
          )
          .query(`
            INSERT INTO THONG_BAO (
              ma_nguoi_dung,
              loai_thong_bao,
              tieu_de,
              noi_dung,
              loai_tham_chieu,
              ma_tham_chieu,
              da_doc,
              ngay_tao
            )
            VALUES (
              @ma_nguoi_dung,
              @loai_thong_bao,
              @tieu_de,
              @noi_dung,
              @loai_tham_chieu,
              @ma_tham_chieu,
              0,
              SYSUTCDATETIME()
            )
          `);

        await transaction.commit();

        return res.json({
          message:
            'Đã từ chối tài liệu',

          document:
            updateResult.recordset[0],

          ly_do:
            lyDo
        });

      } catch (transactionError) {

        try {
          await transaction.rollback();
        } catch (rollbackError) {
          console.error(
            '[REJECT ROLLBACK]',
            rollbackError
          );
        }

        throw transactionError;
      }

    } catch (err) {
      next(err);
    }
  }
);

/*
|--------------------------------------------------------------------------
| PATCH /api/documents/admin/:id/hide
|--------------------------------------------------------------------------
*/

router.patch(
  '/admin/:id/hide',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireAdmin,

  async (req, res, next) => {
    try {
      const maTaiLieu =
        Number(req.params.id);

      if (
        !Number.isInteger(maTaiLieu) ||
        maTaiLieu <= 0
      ) {
        return res.status(400).json({
          message:
            'Mã tài liệu không hợp lệ'
        });
      }

      const pool =
        await poolPromise;

      const transaction =
        new sql.Transaction(pool);

      try {
        await transaction.begin();

        const updateRequest =
          new sql.Request(
            transaction
          );

        const result =
          await updateRequest
            .input(
              'id',
              sql.Int,
              maTaiLieu
            )
            .query(`
              UPDATE TAI_LIEU
              SET
                trang_thai =
                  'hidden',
                ngay_cap_nhat =
                  SYSUTCDATETIME()
              OUTPUT INSERTED.*
              WHERE
                ma_tai_lieu = @id
                AND da_xoa = 0
            `);

        if (!result.recordset[0]) {
          throw new Error(
            'Không tìm thấy tài liệu'
          );
        }

        const auditRequest =
          new sql.Request(
            transaction
          );

        await auditRequest
          .input(
            'ma_nguoi_thuc_hien',
            sql.Int,
            req.currentUser.ma_nguoi_dung
          )
          .input(
            'hanh_dong',
            sql.VarChar(100),
            'HIDE_DOCUMENT'
          )
          .input(
            'loai_thuc_the',
            sql.VarChar(50),
            'tai_lieu'
          )
          .input(
            'ma_thuc_the',
            sql.Int,
            maTaiLieu
          )
          .input(
            'chi_tiet',
            sql.NVarChar(sql.MAX),
            `Ẩn tài liệu "${result.recordset[0].tieu_de}"`
          )
          .query(`
            INSERT INTO NHAT_KY_KIEM_TOAN (
              ma_nguoi_thuc_hien,
              hanh_dong,
              loai_thuc_the,
              ma_thuc_the,
              chi_tiet,
              ngay_tao
            )
            VALUES (
              @ma_nguoi_thuc_hien,
              @hanh_dong,
              @loai_thuc_the,
              @ma_thuc_the,
              @chi_tiet,
              SYSUTCDATETIME()
            )
          `);

        // Thông báo cho tác giả rằng tài liệu đã bị Admin ẩn (UC-D10)
        const hiddenDoc = result.recordset[0];
        if (hiddenDoc?.ma_nguoi_dang) {
          const notifyReq = new sql.Request(transaction);
          await notifyReq
            .input('ma_nguoi_dung', sql.Int, hiddenDoc.ma_nguoi_dang)
            .input('loai_thong_bao', sql.VarChar(50), 'reported_hidden')
            .input('tieu_de', sql.NVarChar(255), 'Tài liệu của bạn đã bị tạm ẩn')
            .input(
              'noi_dung',
              sql.NVarChar(sql.MAX),
              `Tài liệu "${hiddenDoc.tieu_de}" đã bị quản trị viên tạm ẩn để rà soát nội dung.`
            )
            .input('loai_tham_chieu', sql.VarChar(50), 'bao_cao')
            .input('ma_tham_chieu', sql.Int, maTaiLieu)
            .query(`
              INSERT INTO THONG_BAO (
                ma_nguoi_dung, loai_thong_bao, tieu_de, noi_dung,
                loai_tham_chieu, ma_tham_chieu, da_doc, ngay_tao
              )
              VALUES (
                @ma_nguoi_dung, @loai_thong_bao, @tieu_de, @noi_dung,
                @loai_tham_chieu, @ma_tham_chieu, 0, SYSUTCDATETIME()
              )
            `);
        }

        await transaction.commit();

        return res.json({
          message:
            'Đã ẩn tài liệu',

          document:
            result.recordset[0]
        });

      } catch (transactionError) {

        try {
          await transaction.rollback();
        } catch (rollbackError) {
          console.error(
            '[HIDE ROLLBACK]',
            rollbackError
          );
        }

        if (
          transactionError.message ===
          'Không tìm thấy tài liệu'
        ) {
          return res.status(404).json({
            message:
              'Không tìm thấy tài liệu'
          });
        }

        throw transactionError;
      }

    } catch (err) {
      next(err);
    }
  }
);

/*
|--------------------------------------------------------------------------
| DELETE /api/documents/admin/:id
|--------------------------------------------------------------------------
*/

router.delete(
  '/admin/:id',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireAdmin,

  async (req, res, next) => {
    try {
      const maTaiLieu =
        Number(req.params.id);

      if (
        !Number.isInteger(maTaiLieu) ||
        maTaiLieu <= 0
      ) {
        return res.status(400).json({
          message:
            'Mã tài liệu không hợp lệ'
        });
      }

      const pool =
        await poolPromise;

      const transaction =
        new sql.Transaction(pool);

      try {
        await transaction.begin();

        const updateRequest =
          new sql.Request(
            transaction
          );

        const result =
          await updateRequest
            .input(
              'id',
              sql.Int,
              maTaiLieu
            )
            .query(`
              UPDATE TAI_LIEU
              SET
                da_xoa = 1,
                ngay_cap_nhat =
                  SYSUTCDATETIME()
              OUTPUT INSERTED.*
              WHERE
                ma_tai_lieu = @id
            `);

        if (!result.recordset[0]) {
          throw new Error(
            'Không tìm thấy tài liệu'
          );
        }

        const auditRequest =
          new sql.Request(
            transaction
          );

        await auditRequest
          .input(
            'ma_nguoi_thuc_hien',
            sql.Int,
            req.currentUser.ma_nguoi_dung
          )
          .input(
            'hanh_dong',
            sql.VarChar(100),
            'DELETE_DOCUMENT'
          )
          .input(
            'loai_thuc_the',
            sql.VarChar(50),
            'tai_lieu'
          )
          .input(
            'ma_thuc_the',
            sql.Int,
            maTaiLieu
          )
          .input(
            'chi_tiet',
            sql.NVarChar(sql.MAX),
            'Xóa mềm tài liệu'
          )
          .query(`
            INSERT INTO NHAT_KY_KIEM_TOAN (
              ma_nguoi_thuc_hien,
              hanh_dong,
              loai_thuc_the,
              ma_thuc_the,
              chi_tiet,
              ngay_tao
            )
            VALUES (
              @ma_nguoi_thuc_hien,
              @hanh_dong,
              @loai_thuc_the,
              @ma_thuc_the,
              @chi_tiet,
              SYSUTCDATETIME()
            )
          `);

        await transaction.commit();

        return res.json({
          message:
            'Đã xóa mềm tài liệu',

          document:
            result.recordset[0]
        });

      } catch (transactionError) {

        try {
          await transaction.rollback();
        } catch (rollbackError) {
          console.error(
            '[DELETE ROLLBACK]',
            rollbackError
          );
        }

        if (
          transactionError.message ===
          'Không tìm thấy tài liệu'
        ) {
          return res.status(404).json({
            message:
              'Không tìm thấy tài liệu'
          });
        }

        throw transactionError;
      }

    } catch (err) {
      next(err);
    }
  }
);

/*
|--------------------------------------------------------------------------
| PATCH /api/documents/admin/:id/restore
|--------------------------------------------------------------------------
*/

router.patch(
  '/admin/:id/restore',
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireAdmin,

  async (req, res, next) => {
    try {
      const maTaiLieu =
        Number(req.params.id);

      if (
        !Number.isInteger(maTaiLieu) ||
        maTaiLieu <= 0
      ) {
        return res.status(400).json({
          message:
            'Mã tài liệu không hợp lệ'
        });
      }

      const pool =
        await poolPromise;

      const transaction =
        new sql.Transaction(pool);

      try {
        await transaction.begin();

        const updateRequest =
          new sql.Request(
            transaction
          );

        const result =
          await updateRequest
            .input(
              'id',
              sql.Int,
              maTaiLieu
            )
            .query(`
              UPDATE TAI_LIEU
              SET
                da_xoa = 0,
                trang_thai =
                  'approved',
                ngay_cap_nhat =
                  SYSUTCDATETIME()
              OUTPUT INSERTED.*
              WHERE
                ma_tai_lieu = @id
            `);

        if (!result.recordset[0]) {
          throw new Error(
            'Không tìm thấy tài liệu'
          );
        }

        const auditRequest =
          new sql.Request(
            transaction
          );

        await auditRequest
          .input(
            'ma_nguoi_thuc_hien',
            sql.Int,
            req.currentUser.ma_nguoi_dung
          )
          .input(
            'hanh_dong',
            sql.VarChar(100),
            'RESTORE_DOCUMENT'
          )
          .input(
            'loai_thuc_the',
            sql.VarChar(50),
            'tai_lieu'
          )
          .input(
            'ma_thuc_the',
            sql.Int,
            maTaiLieu
          )
          .input(
            'chi_tiet',
            sql.NVarChar(sql.MAX),
            'Khôi phục tài liệu'
          )
          .query(`
            INSERT INTO NHAT_KY_KIEM_TOAN (
              ma_nguoi_thuc_hien,
              hanh_dong,
              loai_thuc_the,
              ma_thuc_the,
              chi_tiet,
              ngay_tao
            )
            VALUES (
              @ma_nguoi_thuc_hien,
              @hanh_dong,
              @loai_thuc_the,
              @ma_thuc_the,
              @chi_tiet,
              SYSUTCDATETIME()
            )
          `);

        await transaction.commit();

        return res.json({
          message:
            'Đã khôi phục tài liệu',

          document:
            result.recordset[0]
        });

      } catch (transactionError) {

        try {
          await transaction.rollback();
        } catch (rollbackError) {
          console.error(
            '[RESTORE ROLLBACK]',
            rollbackError
          );
        }

        if (
          transactionError.message ===
          'Không tìm thấy tài liệu'
        ) {
          return res.status(404).json({
            message:
              'Không tìm thấy tài liệu'
          });
        }

        throw transactionError;
      }

    } catch (err) {
      next(err);
    }
  }
);

/*
|--------------------------------------------------------------------------
| ERROR HANDLER RIÊNG CHO MULTER
|--------------------------------------------------------------------------
*/

router.use(
  (err, req, res, next) => {

    if (
      err instanceof multer.MulterError
    ) {
      if (
        err.code ===
        'LIMIT_FILE_SIZE'
      ) {
        return res.status(400).json({
          message:
            'File vượt quá giới hạn 50MB'
        });
      }

      return res.status(400).json({
        message:
          err.message
      });
    }

    if (
      err.message &&
      (
        err.message.includes(
          'Định dạng file'
        ) ||
        err.message.includes(
          'MIME type'
        )
      )
    ) {
      return res.status(400).json({
        message:
          err.message
      });
    }

    next(err);
  }
);

module.exports = router;
