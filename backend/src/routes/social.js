/*
|--------------------------------------------------------------------------
| routes/social.js — Luồng C: Tìm kiếm & Tương tác (Search & Social)
| Phụ trách: Giáp Chí Thanh
|--------------------------------------------------------------------------
| Mount trong server.js:  app.use('/api/social', require('./routes/social'));
|
| SINH VIÊN (mobile)
|   GET    /categories                         Danh mục lọc (trường, môn, loại)
|   GET    /documents/search                   Tìm kiếm + lọc + sắp xếp + phân trang
|   GET    /documents/:id/comments             Danh sách bình luận
|   POST   /documents/:id/comments             Bình luận / trả lời
|   DELETE /comments/:id                       Xóa mềm bình luận của mình
|   GET    /documents/:id/ratings/summary      Tổng hợp đánh giá
|   POST   /documents/:id/ratings              Đánh giá 1–5 sao
|   GET    /documents/:id/report-status        Số báo cáo hiện tại / ngưỡng ẩn
|   POST   /reports                            Báo cáo tài liệu / bình luận
|
| MODERATOR / ADMIN (web admin)
|   GET    /admin/reports                      Danh sách báo cáo vi phạm
|   POST   /admin/reports/:id/resolve          Xử lý: keep | hide | delete
|
| ADMIN (web admin)
|   GET|POST|PUT|DELETE /admin/subjects[/:id]  Quản lý Môn học
|   GET|POST|PUT|DELETE /admin/doc-types[/:id] Quản lý Loại tài liệu
*/

const express = require('express');

const { sql, poolPromise } = require('../config/db');
const { auth: firebaseAuth } = require('../config/firebaseAdmin');
const {
  requireFirebaseAuth,
  loadDbUser,
  requireActiveUser,
  requireVerifiedUser
} = require('../middlewares/auth');

const router = express.Router();

/* ------------------------------------------------------------------ */
/* HẰNG SỐ NGHIỆP VỤ                                                   */
/* ------------------------------------------------------------------ */

const REPORT_HIDE_THRESHOLD = 3;          // ≥3 báo cáo từ 3 user khác nhau → hidden
const COMMENT_MAX_LENGTH = 2000;
const COMMENT_MIN_INTERVAL_SECONDS = 10;  // tối thiểu 10s giữa 2 bình luận
const COMMENT_MAX_PER_MINUTE = 5;         // tối đa 5 bình luận / phút
const RATING_COMMENT_MIN_LENGTH = 10;     // nhận xét kèm đánh giá (nếu có) ≥ 10 ký tự
const SEARCH_MAX_LIMIT = 50;
const USE_FULLTEXT = process.env.SOCIAL_FULLTEXT === 'true'; // bật khi đã chạy social-fulltext.sql

const SORTS = {
  newest: 'tl.ngay_tao DESC',
  most_downloaded: 'tl.luot_tai DESC, tl.ngay_tao DESC',
  top_rated: 'tl.diem_danh_gia_tb DESC, tl.so_luot_danh_gia DESC, tl.ngay_tao DESC',
  most_viewed: 'tl.luot_xem DESC, tl.ngay_tao DESC'
};

const REPORT_REASONS = [
  'Tài liệu sai lệch môn học / nội dung spam',
  'Vi phạm bản quyền giảng viên / nhà trường',
  'Nội dung phản cảm hoặc từ ngữ cấm',
  'Khác'
];

// Danh sách từ cấm cơ bản — có thể mở rộng hoặc chuyển vào DB sau.
const BANNED_WORDS = [
  'đm', 'dm', 'đmm', 'vcl', 'vl', 'vkl', 'đéo', 'địt', 'đụ', 'lồn', 'cặc',
  'buồi', 'óc chó', 'ngu như chó', 'fuck', 'shit', 'bitch', 'dick'
];

/* ------------------------------------------------------------------ */
/* HELPER CHUNG                                                        */
/* ------------------------------------------------------------------ */

function toPositiveInt(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function badRequest(res, message) {
  return res.status(400).json({ message });
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const bannedRegex = new RegExp(
  `(^|[^\\p{L}\\p{N}])(${BANNED_WORDS.map(escapeRegex).join('|')})(?=$|[^\\p{L}\\p{N}])`,
  'giu'
);

/** Thay từ cấm bằng *** . Trả về { text, hasBanned }. */
function filterBannedWords(text) {
  let hasBanned = false;
  const filtered = text.replace(bannedRegex, (match, prefix, word) => {
    hasBanned = true;
    return prefix + '*'.repeat(Math.max(3, word.length));
  });
  return { text: filtered, hasBanned };
}

/** Escape ký tự đặc biệt của LIKE trong SQL Server. */
function escapeLike(text) {
  return text.replace(/[[%_]/g, (ch) => `[${ch}]`);
}

function isModerator(user) {
  return !!user && (user.vai_tro === 'moderator' || user.vai_tro === 'admin');
}

function requireModerator(req, res, next) {
  if (!isModerator(req.currentUser)) {
    return res.status(403).json({ message: 'Chỉ Moderator hoặc Admin mới có quyền xử lý báo cáo' });
  }
  next();
}

function requireAdminRole(req, res, next) {
  if (!req.currentUser || req.currentUser.vai_tro !== 'admin') {
    return res.status(403).json({ message: 'Chỉ Admin mới có quyền quản lý danh mục' });
  }
  next();
}

/**
 * Xác thực không bắt buộc: có token hợp lệ → gắn req.currentUser,
 * không có / sai token → vẫn cho đi tiếp như khách vãng lai.
 */
async function optionalUser(req, res, next) {
  req.currentUser = null;
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return next();

  try {
    const token = header.substring(7).trim();
    const decoded = await firebaseAuth.verifyIdToken(token);
    const pool = await poolPromise;
    const result = await pool.request()
      .input('uid', sql.VarChar(128), decoded.uid)
      .query('SELECT * FROM NGUOI_DUNG WHERE uid_firebase = @uid');
    req.currentUser = result.recordset[0] || null;
  } catch (err) {
    console.warn('[SOCIAL] optionalUser: token không hợp lệ, xử lý như khách');
  }
  next();
}

// Chuỗi middleware cho thao tác ghi của sinh viên
const studentWrite = [requireFirebaseAuth, loadDbUser, requireActiveUser, requireVerifiedUser];
const moderatorOnly = [requireFirebaseAuth, loadDbUser, requireActiveUser, requireModerator];
const adminOnly = [requireFirebaseAuth, loadDbUser, requireActiveUser, requireAdminRole];

async function createNotification(executor, { userId, type, title, content, refType = 'tai_lieu', refId }) {
  await executor.request()
    .input('ma_nguoi_dung', sql.Int, userId)
    .input('loai_thong_bao', sql.VarChar(50), type)
    .input('tieu_de', sql.NVarChar(255), title)
    .input('noi_dung', sql.NVarChar(sql.MAX), content)
    .input('loai_tham_chieu', sql.VarChar(50), refType)
    .input('ma_tham_chieu', sql.Int, refId)
    .query(`
      INSERT INTO THONG_BAO (ma_nguoi_dung, loai_thong_bao, tieu_de, noi_dung,
                             loai_tham_chieu, ma_tham_chieu, da_doc, ngay_tao)
      VALUES (@ma_nguoi_dung, @loai_thong_bao, @tieu_de, @noi_dung,
              @loai_tham_chieu, @ma_tham_chieu, 0, SYSUTCDATETIME())
    `);
}

async function writeAuditLog(executor, { userId, action, entityType, entityId, detail }) {
  await executor.request()
    .input('ma_nguoi_thuc_hien', sql.Int, userId)
    .input('hanh_dong', sql.VarChar(50), action)
    .input('loai_thuc_the', sql.VarChar(50), entityType)
    .input('ma_thuc_the', sql.Int, entityId)
    .input('chi_tiet', sql.NVarChar(sql.MAX), detail)
    .query(`
      INSERT INTO NHAT_KY_KIEM_TOAN (ma_nguoi_thuc_hien, hanh_dong, loai_thuc_the,
                                     ma_thuc_the, chi_tiet, ngay_tao)
      VALUES (@ma_nguoi_thuc_hien, @hanh_dong, @loai_thuc_the,
              @ma_thuc_the, @chi_tiet, SYSUTCDATETIME())
    `);
}

/** Lấy tài liệu (chưa xóa). Trả null nếu không có. */
async function getDocument(pool, maTaiLieu) {
  const result = await pool.request()
    .input('id', sql.Int, maTaiLieu)
    .query(`
      SELECT ma_tai_lieu, ma_nguoi_dang, tieu_de, trang_thai, dang_an_danh,
             diem_danh_gia_tb, so_luot_danh_gia
      FROM TAI_LIEU
      WHERE ma_tai_lieu = @id AND da_xoa = 0
    `);
  return result.recordset[0] || null;
}

/** Tài liệu có được xem các tương tác không (approved, hoặc chủ/moderator). */
function canViewDocument(doc, user) {
  if (!doc) return false;
  if (doc.trang_thai === 'approved') return true;
  if (!user) return false;
  return isModerator(user) || user.ma_nguoi_dung === doc.ma_nguoi_dang;
}

/* ================================================================== */
/* 1. DANH MỤC CHO BỘ LỌC — app cache vào SQLite CACHE_DANH_MUC        */
/* ================================================================== */

router.get('/categories', async (req, res, next) => {
  try {
    const pool = await poolPromise;
    const [schools, subjects, types] = await Promise.all([
      pool.request().query(`
        SELECT ma_truong AS ma_muc, ten_truong AS ten_muc, ma_code
        FROM TRUONG_HOC ORDER BY ten_truong`),
      pool.request().query(`
        SELECT ma_mon_hoc AS ma_muc, ten_mon AS ten_muc, ma_code_mon, ma_truong
        FROM MON_HOC ORDER BY ten_mon`),
      pool.request().query(`
        SELECT ma_loai AS ma_muc, ten_loai AS ten_muc
        FROM LOAI_TAI_LIEU WHERE dang_su_dung = 1 ORDER BY ten_loai`)
    ]);

    res.json({
      truong: schools.recordset,
      mon_hoc: subjects.recordset,
      loai_tai_lieu: types.recordset,
      ly_do_bao_cao: REPORT_REASONS
    });
  } catch (err) {
    next(err);
  }
});

/* ================================================================== */
/* 2. TÌM KIẾM NÂNG CAO                                                */
/*    q, ma_truong, ma_mon_hoc, ma_loai, nam_hoc, sort, page, limit    */
/* ================================================================== */

router.get('/documents/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 200);
    const maTruong = toPositiveInt(req.query.ma_truong);
    const maMonHoc = toPositiveInt(req.query.ma_mon_hoc);
    const maLoai = toPositiveInt(req.query.ma_loai);
    const namHoc = req.query.nam_hoc ? String(req.query.nam_hoc).trim().slice(0, 20) : null;
    const sortKey = SORTS[req.query.sort] ? req.query.sort : 'newest';
    const page = toPositiveInt(req.query.page) || 1;
    const limit = Math.min(toPositiveInt(req.query.limit) || 20, SEARCH_MAX_LIMIT);
    const offset = (page - 1) * limit;

    const pool = await poolPromise;
    const request = pool.request();
    const where = [`tl.trang_thai = 'approved'`, 'tl.da_xoa = 0'];

    if (maTruong) {
      request.input('ma_truong', sql.Int, maTruong);
      where.push('COALESCE(mh.ma_truong, nd.ma_truong) = @ma_truong');
    }
    if (maMonHoc) {
      request.input('ma_mon_hoc', sql.Int, maMonHoc);
      where.push('tl.ma_mon_hoc = @ma_mon_hoc');
    }
    if (maLoai) {
      request.input('ma_loai', sql.Int, maLoai);
      where.push('tl.ma_loai_tai_lieu = @ma_loai');
    }
    if (namHoc) {
      request.input('nam_hoc', sql.VarChar(20), namHoc);
      where.push('tl.nam_hoc = @nam_hoc');
    }

    // Tách từ khóa (tối đa 5 từ). Mỗi từ phải khớp ít nhất 1 cột.
    const tokens = q.split(/\s+/).filter(Boolean).slice(0, 5);

    if (tokens.length > 0) {
      if (USE_FULLTEXT) {
        // Full-text search của SQL Server (cần chạy social-fulltext.sql trước)
        const ftQuery = tokens.map((t) => `"${t.replace(/"/g, '')}*"`).join(' AND ');
        request.input('ft', sql.NVarChar(400), ftQuery);
        request.input('kw_all', sql.NVarChar(210), `%${escapeLike(q)}%`);
        where.push(`(CONTAINS((tl.tieu_de, tl.mo_ta, tl.ten_giang_vien), @ft)
                     OR mh.ten_mon LIKE @kw_all OR mh.ma_code_mon LIKE @kw_all)`);
      } else {
        tokens.forEach((token, i) => {
          request.input(`kw${i}`, sql.NVarChar(210), `%${escapeLike(token)}%`);
          where.push(`(tl.tieu_de LIKE @kw${i} OR tl.mo_ta LIKE @kw${i}
                       OR tl.ten_giang_vien LIKE @kw${i}
                       OR mh.ten_mon LIKE @kw${i} OR mh.ma_code_mon LIKE @kw${i})`);
        });
      }
    }

    request.input('offset', sql.Int, offset);
    request.input('limit', sql.Int, limit);

    const result = await request.query(`
      SELECT
        tl.ma_tai_lieu, tl.tieu_de, tl.mo_ta, tl.nam_hoc, tl.ten_giang_vien,
        tl.dinh_dang_file, tl.dung_luong, tl.luot_xem, tl.luot_tai,
        tl.diem_danh_gia_tb, tl.so_luot_danh_gia, tl.ngay_tao,
        tl.ma_mon_hoc, tl.ma_loai_tai_lieu, tl.dang_an_danh, tl.trang_thai,
        mh.ten_mon AS ten_mon_hoc, mh.ma_code_mon,
        ltt.ten_loai,
        th.ten_truong,
        CASE WHEN tl.dang_an_danh = 1 THEN N'Người dùng ẩn danh' ELSE nd.ho_ten END AS ten_nguoi_dang,
        COUNT(*) OVER() AS total_count
      FROM TAI_LIEU tl
      INNER JOIN NGUOI_DUNG nd ON tl.ma_nguoi_dang = nd.ma_nguoi_dung
      LEFT JOIN MON_HOC mh ON tl.ma_mon_hoc = mh.ma_mon_hoc
      LEFT JOIN LOAI_TAI_LIEU ltt ON tl.ma_loai_tai_lieu = ltt.ma_loai
      LEFT JOIN TRUONG_HOC th ON th.ma_truong = COALESCE(mh.ma_truong, nd.ma_truong)
      WHERE ${where.join(' AND ')}
      ORDER BY ${SORTS[sortKey]}
      OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
    `);

    const total = result.recordset[0]?.total_count || 0;
    const items = result.recordset.map(({ total_count, ...row }) => row);

    res.json({
      items,
      page,
      limit,
      total,
      has_more: offset + items.length < total,
      sort: sortKey
    });
  } catch (err) {
    next(err);
  }
});

/* ================================================================== */
/* 3. BÌNH LUẬN                                                        */
/* ================================================================== */

router.get('/documents/:id/comments', optionalUser, async (req, res, next) => {
  try {
    const maTaiLieu = toPositiveInt(req.params.id);
    if (!maTaiLieu) return badRequest(res, 'Mã tài liệu không hợp lệ');

    const pool = await poolPromise;
    const doc = await getDocument(pool, maTaiLieu);
    if (!canViewDocument(doc, req.currentUser)) {
      return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
    }

    const result = await pool.request()
      .input('id', sql.Int, maTaiLieu)
      .input('me', sql.Int, req.currentUser?.ma_nguoi_dung || 0)
      .query(`
        SELECT
          bl.ma_binh_luan, bl.ma_tai_lieu, bl.ma_nguoi_dung, bl.ma_binh_luan_goc,
          CASE WHEN bl.da_xoa = 1 THEN N'' ELSE bl.noi_dung END AS noi_dung,
          bl.da_xoa, bl.ngay_tao,
          nd.ho_ten, nd.link_anh_dai_dien, nd.vai_tro, nd.nam_hoc,
          CAST(CASE WHEN bl.ma_nguoi_dung = tl.ma_nguoi_dang AND tl.dang_an_danh = 0
                    THEN 1 ELSE 0 END AS BIT) AS la_tac_gia,
          CAST(CASE WHEN bl.ma_nguoi_dung = @me THEN 1 ELSE 0 END AS BIT) AS la_cua_toi
        FROM BINH_LUAN bl
        INNER JOIN NGUOI_DUNG nd ON bl.ma_nguoi_dung = nd.ma_nguoi_dung
        INNER JOIN TAI_LIEU tl ON bl.ma_tai_lieu = tl.ma_tai_lieu
        WHERE bl.ma_tai_lieu = @id
        ORDER BY bl.ngay_tao ASC
      `);

    // Bỏ bình luận đã xóa mà không còn câu trả lời nào
    const rows = result.recordset;
    const hasReplies = new Set(rows.filter((r) => !r.da_xoa).map((r) => r.ma_binh_luan_goc));
    const items = rows.filter((r) => !r.da_xoa || hasReplies.has(r.ma_binh_luan));

    res.json({
      items,
      total: items.filter((r) => !r.da_xoa).length
    });
  } catch (err) {
    next(err);
  }
});

router.post('/documents/:id/comments', ...studentWrite, async (req, res, next) => {
  try {
    const maTaiLieu = toPositiveInt(req.params.id);
    if (!maTaiLieu) return badRequest(res, 'Mã tài liệu không hợp lệ');

    const raw = String(req.body?.noi_dung || '').trim();
    if (!raw) return badRequest(res, 'Nội dung bình luận không được để trống');
    if (raw.length > COMMENT_MAX_LENGTH) {
      return badRequest(res, `Bình luận tối đa ${COMMENT_MAX_LENGTH} ký tự`);
    }

    const me = req.currentUser;
    const pool = await poolPromise;
    const doc = await getDocument(pool, maTaiLieu);
    if (!doc || doc.trang_thai !== 'approved') {
      return res.status(404).json({ message: 'Tài liệu không tồn tại hoặc chưa được duyệt' });
    }

    // ---- Chống spam: tần suất ----
    const spam = await pool.request()
      .input('me', sql.Int, me.ma_nguoi_dung)
      .input('id', sql.Int, maTaiLieu)
      .input('noi_dung', sql.NVarChar(COMMENT_MAX_LENGTH), raw)
      .query(`
        SELECT
          SUM(CASE WHEN ngay_tao >= DATEADD(SECOND, -60, SYSUTCDATETIME()) THEN 1 ELSE 0 END) AS trong_1_phut,
          MAX(ngay_tao) AS lan_cuoi,
          SUM(CASE WHEN ma_tai_lieu = @id AND noi_dung = @noi_dung
                    AND ngay_tao >= DATEADD(MINUTE, -5, SYSUTCDATETIME()) THEN 1 ELSE 0 END) AS trung_lap
        FROM BINH_LUAN
        WHERE ma_nguoi_dung = @me AND ngay_tao >= DATEADD(MINUTE, -5, SYSUTCDATETIME())
      `);
    const s = spam.recordset[0] || {};
    if ((s.trung_lap || 0) > 0) {
      return res.status(429).json({ message: 'Bạn vừa gửi bình luận giống hệt, vui lòng không spam' });
    }
    if ((s.trong_1_phut || 0) >= COMMENT_MAX_PER_MINUTE) {
      return res.status(429).json({ message: 'Bạn bình luận quá nhanh, vui lòng thử lại sau 1 phút' });
    }
    if (s.lan_cuoi && (Date.now() - new Date(s.lan_cuoi).getTime()) / 1000 < COMMENT_MIN_INTERVAL_SECONDS) {
      return res.status(429).json({
        message: `Vui lòng chờ ${COMMENT_MIN_INTERVAL_SECONDS} giây giữa 2 bình luận`
      });
    }

    // ---- Trả lời: luôn gắn vào bình luận gốc cấp 1 ----
    let parent = null;
    let maGoc = null;
    if (req.body?.ma_binh_luan_goc != null) {
      maGoc = toPositiveInt(req.body.ma_binh_luan_goc);
      if (!maGoc) return badRequest(res, 'Mã bình luận gốc không hợp lệ');
      const p = await pool.request()
        .input('goc', sql.Int, maGoc)
        .query('SELECT ma_binh_luan, ma_tai_lieu, ma_nguoi_dung, ma_binh_luan_goc, da_xoa FROM BINH_LUAN WHERE ma_binh_luan = @goc');
      parent = p.recordset[0];
      if (!parent || parent.ma_tai_lieu !== maTaiLieu || parent.da_xoa) {
        return badRequest(res, 'Bình luận được trả lời không tồn tại');
      }
      if (parent.ma_binh_luan_goc) maGoc = parent.ma_binh_luan_goc;
    }

    // ---- Lọc từ cấm ----
    const { text, hasBanned } = filterBannedWords(raw);

    const inserted = await pool.request()
      .input('ma_tai_lieu', sql.Int, maTaiLieu)
      .input('ma_nguoi_dung', sql.Int, me.ma_nguoi_dung)
      .input('ma_binh_luan_goc', sql.Int, maGoc)
      .input('noi_dung', sql.NVarChar(COMMENT_MAX_LENGTH), text)
      .query(`
        INSERT INTO BINH_LUAN (ma_tai_lieu, ma_nguoi_dung, ma_binh_luan_goc, noi_dung)
        OUTPUT INSERTED.*
        VALUES (@ma_tai_lieu, @ma_nguoi_dung, @ma_binh_luan_goc, @noi_dung)
      `);
    const comment = inserted.recordset[0];

    // ---- Thông báo cho chủ tài liệu & người được trả lời ----
    const preview = text.length > 80 ? `${text.slice(0, 80)}…` : text;
    const who = me.ho_ten || 'Một sinh viên';
    const notified = new Set([me.ma_nguoi_dung]);
    try {
      if (!notified.has(doc.ma_nguoi_dang)) {
        notified.add(doc.ma_nguoi_dang);
        await createNotification(pool, {
          userId: doc.ma_nguoi_dang,
          type: 'new_comment',
          title: 'Bình luận mới trên tài liệu của bạn',
          content: `${who} đã bình luận về "${doc.tieu_de}": ${preview}`,
          refId: maTaiLieu
        });
      }
      if (parent && !notified.has(parent.ma_nguoi_dung)) {
        await createNotification(pool, {
          userId: parent.ma_nguoi_dung,
          type: 'new_comment',
          title: 'Có người trả lời bình luận của bạn',
          content: `${who} đã trả lời bạn trong "${doc.tieu_de}": ${preview}`,
          refId: maTaiLieu
        });
      }
    } catch (notifyErr) {
      console.warn('[SOCIAL] Không gửi được thông báo bình luận:', notifyErr.message);
    }

    res.status(201).json({
      ...comment,
      ho_ten: me.ho_ten,
      link_anh_dai_dien: me.link_anh_dai_dien,
      vai_tro: me.vai_tro,
      nam_hoc: me.nam_hoc,
      la_tac_gia: me.ma_nguoi_dung === doc.ma_nguoi_dang && !doc.dang_an_danh,
      la_cua_toi: true,
      da_loc_tu_cam: hasBanned
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/comments/:id', requireFirebaseAuth, loadDbUser, requireActiveUser, async (req, res, next) => {
  try {
    const maBinhLuan = toPositiveInt(req.params.id);
    if (!maBinhLuan) return badRequest(res, 'Mã bình luận không hợp lệ');

    const pool = await poolPromise;
    const found = await pool.request()
      .input('id', sql.Int, maBinhLuan)
      .query('SELECT ma_binh_luan, ma_nguoi_dung, da_xoa FROM BINH_LUAN WHERE ma_binh_luan = @id');
    const comment = found.recordset[0];

    if (!comment || comment.da_xoa) {
      return res.status(404).json({ message: 'Bình luận không tồn tại' });
    }
    if (comment.ma_nguoi_dung !== req.currentUser.ma_nguoi_dung) {
      return res.status(403).json({ message: 'Bạn chỉ được xóa bình luận của chính mình' });
    }

    await pool.request()
      .input('id', sql.Int, maBinhLuan)
      .query('UPDATE BINH_LUAN SET da_xoa = 1 WHERE ma_binh_luan = @id');

    res.json({ message: 'Đã xóa bình luận', ma_binh_luan: maBinhLuan });
  } catch (err) {
    next(err);
  }
});

/* ================================================================== */
/* 4. ĐÁNH GIÁ 1–5 SAO                                                 */
/* ================================================================== */

router.get('/documents/:id/ratings/summary', optionalUser, async (req, res, next) => {
  try {
    const maTaiLieu = toPositiveInt(req.params.id);
    if (!maTaiLieu) return badRequest(res, 'Mã tài liệu không hợp lệ');

    const pool = await poolPromise;
    const doc = await getDocument(pool, maTaiLieu);
    if (!canViewDocument(doc, req.currentUser)) {
      return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
    }

    const dist = await pool.request()
      .input('id', sql.Int, maTaiLieu)
      .query('SELECT so_sao, COUNT(*) AS so_luong FROM DANH_GIA WHERE ma_tai_lieu = @id GROUP BY so_sao');

    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    dist.recordset.forEach((r) => { distribution[r.so_sao] = r.so_luong; });

    let myRating = null;
    if (req.currentUser) {
      const mine = await pool.request()
        .input('id', sql.Int, maTaiLieu)
        .input('me', sql.Int, req.currentUser.ma_nguoi_dung)
        .query('SELECT so_sao, nhan_xet, ngay_tao FROM DANH_GIA WHERE ma_tai_lieu = @id AND ma_nguoi_dung = @me');
      myRating = mine.recordset[0] || null;
    }

    res.json({
      ma_tai_lieu: maTaiLieu,
      diem_danh_gia_tb: doc.diem_danh_gia_tb,
      so_luot_danh_gia: doc.so_luot_danh_gia,
      phan_bo: distribution,
      danh_gia_cua_toi: myRating,
      la_chu_tai_lieu: !!req.currentUser && req.currentUser.ma_nguoi_dung === doc.ma_nguoi_dang
    });
  } catch (err) {
    next(err);
  }
});

router.post('/documents/:id/ratings', ...studentWrite, async (req, res, next) => {
  const maTaiLieu = toPositiveInt(req.params.id);
  if (!maTaiLieu) return badRequest(res, 'Mã tài liệu không hợp lệ');

  const soSao = Number(req.body?.so_sao);
  if (!Number.isInteger(soSao) || soSao < 1 || soSao > 5) {
    return badRequest(res, 'Số sao phải là số nguyên từ 1 đến 5');
  }

  let nhanXet = req.body?.nhan_xet == null ? null : String(req.body.nhan_xet).trim();
  if (nhanXet === '') nhanXet = null;
  if (nhanXet && nhanXet.length < RATING_COMMENT_MIN_LENGTH) {
    return badRequest(res, `Nhận xét tối thiểu ${RATING_COMMENT_MIN_LENGTH} ký tự`);
  }
  if (nhanXet && nhanXet.length > 1000) return badRequest(res, 'Nhận xét tối đa 1000 ký tự');
  if (nhanXet) nhanXet = filterBannedWords(nhanXet).text;

  const me = req.currentUser;
  let transaction;

  try {
    const pool = await poolPromise;
    const doc = await getDocument(pool, maTaiLieu);
    if (!doc || doc.trang_thai !== 'approved') {
      return res.status(404).json({ message: 'Tài liệu không tồn tại hoặc chưa được duyệt' });
    }
    if (doc.ma_nguoi_dang === me.ma_nguoi_dung) {
      return res.status(403).json({ message: 'Bạn không thể tự đánh giá tài liệu của mình' });
    }

    transaction = new sql.Transaction(pool);
    await transaction.begin();

    const exists = await new sql.Request(transaction)
      .input('id', sql.Int, maTaiLieu)
      .input('me', sql.Int, me.ma_nguoi_dung)
      .query('SELECT 1 AS x FROM DANH_GIA WITH (UPDLOCK, HOLDLOCK) WHERE ma_tai_lieu = @id AND ma_nguoi_dung = @me');
    if (exists.recordset.length > 0) {
      await transaction.rollback();
      return res.status(409).json({ message: 'Bạn đã đánh giá tài liệu này rồi (mỗi người 1 lần)' });
    }

    await new sql.Request(transaction)
      .input('id', sql.Int, maTaiLieu)
      .input('me', sql.Int, me.ma_nguoi_dung)
      .input('so_sao', sql.Int, soSao)
      .input('nhan_xet', sql.NVarChar(1000), nhanXet)
      .query(`INSERT INTO DANH_GIA (ma_tai_lieu, ma_nguoi_dung, so_sao, nhan_xet)
              VALUES (@id, @me, @so_sao, @nhan_xet)`);

    // Tính lại điểm trung bình từ dữ liệu thật
    const updated = await new sql.Request(transaction)
      .input('id', sql.Int, maTaiLieu)
      .query(`
        UPDATE tl SET
          diem_danh_gia_tb = ISNULL(x.tb, 0),
          so_luot_danh_gia = ISNULL(x.sl, 0),
          ngay_cap_nhat = SYSUTCDATETIME()
        FROM TAI_LIEU tl
        OUTER APPLY (
          SELECT ROUND(AVG(CAST(so_sao AS FLOAT)), 1) AS tb, COUNT(*) AS sl
          FROM DANH_GIA WHERE ma_tai_lieu = tl.ma_tai_lieu
        ) x
        WHERE tl.ma_tai_lieu = @id;

        SELECT diem_danh_gia_tb, so_luot_danh_gia FROM TAI_LIEU WHERE ma_tai_lieu = @id;
      `);

    await transaction.commit();

    // Thông báo cho chủ tài liệu khi nhận được đánh giá mới
    if (doc.ma_nguoi_dang && doc.ma_nguoi_dang !== me.ma_nguoi_dung) {
      try {
        const who = me.ho_ten || 'Một sinh viên';
        await createNotification(pool, {
          userId: doc.ma_nguoi_dang,
          type: 'new_rating',
          title: 'Đánh giá mới trên tài liệu của bạn',
          content: `${who} đã đánh giá ${soSao} sao cho "${doc.tieu_de}"${nhanXet ? `: ${nhanXet.slice(0, 80)}` : '.'}`,
          refType: 'tai_lieu',
          refId: maTaiLieu
        });
      } catch (notifyErr) {
        console.warn('[SOCIAL] Không gửi được thông báo đánh giá:', notifyErr.message);
      }
    }

    res.status(201).json({
      message: 'Cảm ơn bạn đã đánh giá',
      so_sao: soSao,
      ...updated.recordset[0]
    });
  } catch (err) {
    if (transaction) {
      try { await transaction.rollback(); } catch (_) { /* đã rollback */ }
    }
    // Vi phạm UNIQUE (2627/2601) khi 2 request đồng thời
    if (err.number === 2627 || err.number === 2601) {
      return res.status(409).json({ message: 'Bạn đã đánh giá tài liệu này rồi (mỗi người 1 lần)' });
    }
    next(err);
  }
});

/* ================================================================== */
/* 5. BÁO CÁO VI PHẠM + TỰ ĐỘNG ẨN                                     */
/* ================================================================== */

async function countDocumentReporters(executor, maTaiLieu) {
  const r = await executor.request()
    .input('id', sql.Int, maTaiLieu)
    .query(`SELECT COUNT(DISTINCT ma_nguoi_bao_cao) AS so_bao_cao
            FROM BAO_CAO_VI_PHAM
            WHERE ma_tai_lieu = @id AND trang_thai = 'pending'`);
  return r.recordset[0].so_bao_cao;
}

router.get('/documents/:id/report-status', optionalUser, async (req, res, next) => {
  try {
    const maTaiLieu = toPositiveInt(req.params.id);
    if (!maTaiLieu) return badRequest(res, 'Mã tài liệu không hợp lệ');

    const pool = await poolPromise;
    const doc = await getDocument(pool, maTaiLieu);
    if (!doc) return res.status(404).json({ message: 'Không tìm thấy tài liệu' });

    const soBaoCao = await countDocumentReporters(pool, maTaiLieu);
    let daBaoCao = false;
    if (req.currentUser) {
      const r = await pool.request()
        .input('id', sql.Int, maTaiLieu)
        .input('me', sql.Int, req.currentUser.ma_nguoi_dung)
        .query('SELECT 1 AS x FROM BAO_CAO_VI_PHAM WHERE ma_tai_lieu = @id AND ma_nguoi_bao_cao = @me');
      daBaoCao = r.recordset.length > 0;
    }

    res.json({
      ma_tai_lieu: maTaiLieu,
      tieu_de: doc.tieu_de,
      so_bao_cao: soBaoCao,
      nguong_an: REPORT_HIDE_THRESHOLD,
      da_an: doc.trang_thai === 'hidden',
      da_bao_cao_boi_toi: daBaoCao,
      ly_do_bao_cao: REPORT_REASONS
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reports', ...studentWrite, async (req, res, next) => {
  try {
    const me = req.currentUser;
    const loai = req.body?.loai_doi_tuong;
    const lyDo = String(req.body?.ly_do_chinh || '').trim();
    let moTa = req.body?.mo_ta_chi_tiet == null ? null : String(req.body.mo_ta_chi_tiet).trim();
    if (moTa === '') moTa = null;

    if (!['tai_lieu', 'binh_luan'].includes(loai)) {
      return badRequest(res, "loai_doi_tuong phải là 'tai_lieu' hoặc 'binh_luan'");
    }
    if (!lyDo) return badRequest(res, 'Vui lòng chọn lý do vi phạm');
    if (lyDo.length > 255) return badRequest(res, 'Lý do tối đa 255 ký tự');
    if (moTa && moTa.length > 2000) return badRequest(res, 'Mô tả tối đa 2000 ký tự');

    const pool = await poolPromise;
    let maTaiLieu = null;
    let maBinhLuan = null;
    let doc = null;

    if (loai === 'tai_lieu') {
      maTaiLieu = toPositiveInt(req.body?.ma_tai_lieu);
      if (!maTaiLieu) return badRequest(res, 'Thiếu ma_tai_lieu');
      doc = await getDocument(pool, maTaiLieu);
      if (!doc || !['approved', 'hidden'].includes(doc.trang_thai)) {
        return res.status(404).json({ message: 'Tài liệu không tồn tại' });
      }
      if (doc.ma_nguoi_dang === me.ma_nguoi_dung) {
        return badRequest(res, 'Bạn không thể báo cáo tài liệu của chính mình');
      }
    } else {
      maBinhLuan = toPositiveInt(req.body?.ma_binh_luan);
      if (!maBinhLuan) return badRequest(res, 'Thiếu ma_binh_luan');
      const c = await pool.request()
        .input('id', sql.Int, maBinhLuan)
        .query('SELECT ma_binh_luan, ma_nguoi_dung, da_xoa FROM BINH_LUAN WHERE ma_binh_luan = @id');
      const comment = c.recordset[0];
      if (!comment || comment.da_xoa) return res.status(404).json({ message: 'Bình luận không tồn tại' });
      if (comment.ma_nguoi_dung === me.ma_nguoi_dung) {
        return badRequest(res, 'Bạn không thể báo cáo bình luận của chính mình');
      }
    }

    // Insert — UNIQUE filtered index chặn báo cáo trùng (1 người / 1 đối tượng)
    let report;
    try {
      const inserted = await pool.request()
        .input('me', sql.Int, me.ma_nguoi_dung)
        .input('loai', sql.VarChar(20), loai)
        .input('ma_tai_lieu', sql.Int, maTaiLieu)
        .input('ma_binh_luan', sql.Int, maBinhLuan)
        .input('ly_do', sql.NVarChar(255), lyDo)
        .input('mo_ta', sql.NVarChar(2000), moTa)
        // Không dùng mệnh đề OUTPUT: BAO_CAO_VI_PHAM có trigger nên SQL Server sẽ báo lỗi
        .query(`
          INSERT INTO BAO_CAO_VI_PHAM (ma_nguoi_bao_cao, loai_doi_tuong, ma_tai_lieu,
                                       ma_binh_luan, ly_do_chinh, mo_ta_chi_tiet)
          VALUES (@me, @loai, @ma_tai_lieu, @ma_binh_luan, @ly_do, @mo_ta);

          SELECT * FROM BAO_CAO_VI_PHAM WHERE ma_bao_cao = SCOPE_IDENTITY();
        `);
      report = inserted.recordset[0];
    } catch (err) {
      if (err.number === 2627 || err.number === 2601) {
        return res.status(409).json({ message: 'Bạn đã báo cáo nội dung này rồi (mỗi người chỉ 1 lần)' });
      }
      throw err;
    }

    let soBaoCao = null;
    let tuDongAn = false;

    if (loai === 'tai_lieu') {
      soBaoCao = await countDocumentReporters(pool, maTaiLieu);

      // Trigger TR_BAOCAO_TU_AN_TAI_LIEU (social-extra.sql) đã ẩn ngay trong DB.
      // Ở đây kiểm tra lại: nếu trigger chưa được cài thì backend tự ẩn (fallback).
      if (doc.trang_thai === 'approved' && soBaoCao >= REPORT_HIDE_THRESHOLD) {
        await pool.request()
          .input('id', sql.Int, maTaiLieu)
          .query(`UPDATE TAI_LIEU SET trang_thai = 'hidden', ngay_cap_nhat = SYSUTCDATETIME()
                  WHERE ma_tai_lieu = @id AND trang_thai = 'approved'`);
        tuDongAn = true;

        try {
          await writeAuditLog(pool, {
            userId: me.ma_nguoi_dung,
            action: 'AUTO_HIDE_DOCUMENT',
            entityType: 'tai_lieu',
            entityId: maTaiLieu,
            detail: `Tự động ẩn tài liệu khi đạt ${soBaoCao}/${REPORT_HIDE_THRESHOLD} báo cáo từ người dùng khác nhau`
          });
          await createNotification(pool, {
            userId: doc.ma_nguoi_dang,
            type: 'reported_hidden',
            title: 'Tài liệu của bạn tạm thời bị ẩn',
            content: `"${doc.tieu_de}" đã nhận ${soBaoCao} báo cáo vi phạm và được tạm ẩn chờ Moderator xem xét.`,
            refType: 'bao_cao',
            refId: maTaiLieu
          });

          // Thông báo cho Ban kiểm duyệt (Admin & Moderator) xử lý gấp (UC9.4)
          const mods = await pool.request().query(`
            SELECT ma_nguoi_dung
            FROM NGUOI_DUNG
            WHERE vai_tro IN ('admin', 'moderator') AND trang_thai_tai_khoan = 'active'
          `);
          for (const mod of mods.recordset || []) {
            if (mod.ma_nguoi_dung !== doc.ma_nguoi_dang) {
              await createNotification(pool, {
                userId: mod.ma_nguoi_dung,
                type: 'reported_hidden',
                title: 'Cần xử lý gấp: Tài liệu tự động bị ẩn',
                content: `Tài liệu "${doc.tieu_de}" (#${maTaiLieu}) vừa nhận đủ ${soBaoCao} báo cáo và đã tự động bị ẩn. Vui lòng kiểm tra xử lý.`,
                refType: 'bao_cao',
                refId: maTaiLieu
              });
            }
          }
        } catch (logErr) {
          console.warn('[SOCIAL] Không ghi được log/thông báo tự ẩn:', logErr.message);
        }
      }
    }

    res.status(201).json({
      message: tuDongAn
        ? 'Đã gửi báo cáo. Tài liệu đã tự động bị ẩn do đủ số báo cáo.'
        : 'Đã gửi báo cáo vi phạm, Moderator sẽ xem xét',
      bao_cao: report,
      so_bao_cao: soBaoCao,
      nguong_an: REPORT_HIDE_THRESHOLD,
      tu_dong_an: tuDongAn
    });
  } catch (err) {
    next(err);
  }
});

/* ================================================================== */
/* 6. WEB ADMIN — XỬ LÝ BÁO CÁO VI PHẠM (Moderator / Admin)            */
/* ================================================================== */

router.get('/admin/reports', ...moderatorOnly, async (req, res, next) => {
  try {
    const trangThai = ['pending', 'resolved'].includes(req.query.trang_thai) ? req.query.trang_thai : null;
    const loai = ['tai_lieu', 'binh_luan'].includes(req.query.loai) ? req.query.loai : null;

    const pool = await poolPromise;
    const request = pool.request();
    const where = ['1 = 1'];
    if (trangThai) { request.input('tt', sql.VarChar(20), trangThai); where.push('bc.trang_thai = @tt'); }
    if (loai) { request.input('loai', sql.VarChar(20), loai); where.push('bc.loai_doi_tuong = @loai'); }

    const result = await request.query(`
      SELECT TOP 500
        bc.*,
        nbc.ho_ten AS ten_nguoi_bao_cao, nbc.email AS email_nguoi_bao_cao,
        nxl.ho_ten AS ten_nguoi_xu_ly,
        -- Đối tượng bị báo cáo
        COALESCE(tl.ma_tai_lieu, tlbl.ma_tai_lieu) AS ma_tai_lieu_lien_quan,
        COALESCE(tl.tieu_de, tlbl.tieu_de) AS tieu_de_tai_lieu,
        tl.trang_thai AS trang_thai_tai_lieu,
        tl.da_xoa AS tai_lieu_da_xoa,
        bl.noi_dung AS noi_dung_binh_luan,
        bl.da_xoa AS binh_luan_da_xoa,
        -- Người sở hữu nội dung vi phạm (Admin dùng để khóa tài khoản ở trang Người dùng)
        COALESCE(tl.ma_nguoi_dang, bl.ma_nguoi_dung) AS ma_nguoi_vi_pham,
        nvp.ho_ten AS ten_nguoi_vi_pham, nvp.email AS email_nguoi_vi_pham,
        nvp.trang_thai_tai_khoan AS trang_thai_nguoi_vi_pham,
        -- Số báo cáo pending trên cùng đối tượng
        (SELECT COUNT(DISTINCT x.ma_nguoi_bao_cao) FROM BAO_CAO_VI_PHAM x
          WHERE x.trang_thai = 'pending'
            AND ((bc.ma_tai_lieu IS NOT NULL AND x.ma_tai_lieu = bc.ma_tai_lieu)
              OR (bc.ma_binh_luan IS NOT NULL AND x.ma_binh_luan = bc.ma_binh_luan))) AS so_bao_cao_cung_doi_tuong
      FROM BAO_CAO_VI_PHAM bc
      INNER JOIN NGUOI_DUNG nbc ON bc.ma_nguoi_bao_cao = nbc.ma_nguoi_dung
      LEFT JOIN NGUOI_DUNG nxl ON bc.ma_nguoi_xu_ly = nxl.ma_nguoi_dung
      LEFT JOIN TAI_LIEU tl ON bc.ma_tai_lieu = tl.ma_tai_lieu
      LEFT JOIN BINH_LUAN bl ON bc.ma_binh_luan = bl.ma_binh_luan
      LEFT JOIN TAI_LIEU tlbl ON bl.ma_tai_lieu = tlbl.ma_tai_lieu
      LEFT JOIN NGUOI_DUNG nvp ON nvp.ma_nguoi_dung = COALESCE(tl.ma_nguoi_dang, bl.ma_nguoi_dung)
      WHERE ${where.join(' AND ')}
      ORDER BY CASE WHEN bc.trang_thai = 'pending' THEN 0 ELSE 1 END,
               so_bao_cao_cung_doi_tuong DESC, bc.ngay_tao DESC
    `);

    const stats = await pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM BAO_CAO_VI_PHAM WHERE trang_thai = 'pending') AS cho_xu_ly,
        (SELECT COUNT(*) FROM BAO_CAO_VI_PHAM WHERE trang_thai = 'resolved') AS da_xu_ly,
        (SELECT COUNT(*) FROM TAI_LIEU WHERE trang_thai = 'hidden' AND da_xoa = 0) AS tai_lieu_dang_an
    `);

    res.json({ items: result.recordset, stats: stats.recordset[0], nguong_an: REPORT_HIDE_THRESHOLD });
  } catch (err) {
    next(err);
  }
});

const RESOLVE_TEXT = {
  keep: 'Giữ nguyên nội dung',
  hide: 'Ẩn nội dung',
  delete: 'Xóa nội dung'
};

router.post('/admin/reports/:id/resolve', ...moderatorOnly, async (req, res, next) => {
  const maBaoCao = toPositiveInt(req.params.id);
  if (!maBaoCao) return badRequest(res, 'Mã báo cáo không hợp lệ');

  const hanhDong = req.body?.hanh_dong;
  if (!RESOLVE_TEXT[hanhDong]) return badRequest(res, "hanh_dong phải là 'keep', 'hide' hoặc 'delete'");
  const ghiChu = req.body?.ghi_chu ? String(req.body.ghi_chu).trim().slice(0, 200) : '';

  const me = req.currentUser;
  let transaction;

  try {
    const pool = await poolPromise;
    const found = await pool.request()
      .input('id', sql.Int, maBaoCao)
      .query('SELECT * FROM BAO_CAO_VI_PHAM WHERE ma_bao_cao = @id');
    const report = found.recordset[0];
    if (!report) return res.status(404).json({ message: 'Không tìm thấy báo cáo' });
    if (report.trang_thai !== 'pending') return res.status(409).json({ message: 'Báo cáo này đã được xử lý' });

    transaction = new sql.Transaction(pool);
    await transaction.begin();
    const tx = () => new sql.Request(transaction);
    const txExecutor = { request: tx }; // cho helper ghi log/thông báo chạy trong cùng transaction

    let ownerId = null;
    let maTaiLieuThongBao = null;
    let tieuDe = '';

    if (report.loai_doi_tuong === 'tai_lieu') {
      const d = await tx().input('id', sql.Int, report.ma_tai_lieu)
        .query('SELECT ma_tai_lieu, ma_nguoi_dang, tieu_de, trang_thai FROM TAI_LIEU WHERE ma_tai_lieu = @id');
      const doc = d.recordset[0];
      ownerId = doc?.ma_nguoi_dang;
      maTaiLieuThongBao = doc?.ma_tai_lieu;
      tieuDe = doc?.tieu_de || '';

      if (hanhDong === 'keep') {
        // Khôi phục nếu đang bị ẩn tự động
        await tx().input('id', sql.Int, report.ma_tai_lieu)
          .query(`UPDATE TAI_LIEU SET trang_thai = 'approved', ngay_cap_nhat = SYSUTCDATETIME()
                  WHERE ma_tai_lieu = @id AND trang_thai = 'hidden'`);
      } else if (hanhDong === 'hide') {
        await tx().input('id', sql.Int, report.ma_tai_lieu)
          .query(`UPDATE TAI_LIEU SET trang_thai = 'hidden', ngay_cap_nhat = SYSUTCDATETIME()
                  WHERE ma_tai_lieu = @id`);
      } else {
        await tx().input('id', sql.Int, report.ma_tai_lieu)
          .query(`UPDATE TAI_LIEU SET da_xoa = 1, ngay_cap_nhat = SYSUTCDATETIME()
                  WHERE ma_tai_lieu = @id`);
      }
    } else {
      const c = await tx().input('id', sql.Int, report.ma_binh_luan)
        .query(`SELECT bl.ma_nguoi_dung, bl.ma_tai_lieu, tl.tieu_de
                FROM BINH_LUAN bl JOIN TAI_LIEU tl ON bl.ma_tai_lieu = tl.ma_tai_lieu
                WHERE bl.ma_binh_luan = @id`);
      const comment = c.recordset[0];
      ownerId = comment?.ma_nguoi_dung;
      maTaiLieuThongBao = comment?.ma_tai_lieu;
      tieuDe = comment?.tieu_de || '';

      // Bình luận không có trạng thái "ẩn" riêng → ẩn/xóa đều là xóa mềm
      if (hanhDong !== 'keep') {
        await tx().input('id', sql.Int, report.ma_binh_luan)
          .query('UPDATE BINH_LUAN SET da_xoa = 1 WHERE ma_binh_luan = @id');
      }
    }

    // Lấy danh sách người báo cáo trước khi đóng để gửi thông báo phản hồi (UC9.4)
    const reportersRes = await tx()
      .input('ma_tai_lieu', sql.Int, report.ma_tai_lieu)
      .input('ma_binh_luan', sql.Int, report.ma_binh_luan)
      .query(`
        SELECT DISTINCT ma_nguoi_bao_cao
        FROM BAO_CAO_VI_PHAM
        WHERE trang_thai = 'pending'
          AND ((@ma_tai_lieu IS NOT NULL AND ma_tai_lieu = @ma_tai_lieu)
            OR (@ma_binh_luan IS NOT NULL AND ma_binh_luan = @ma_binh_luan))
      `);
    const reporterIds = (reportersRes.recordset || []).map((r) => r.ma_nguoi_bao_cao);

    // Đóng toàn bộ báo cáo pending của cùng đối tượng
    const ketQua = ghiChu ? `${RESOLVE_TEXT[hanhDong]} — ${ghiChu}` : RESOLVE_TEXT[hanhDong];
    const closed = await tx()
      .input('ket_qua', sql.NVarChar(255), ketQua)
      .input('me', sql.Int, me.ma_nguoi_dung)
      .input('ma_tai_lieu', sql.Int, report.ma_tai_lieu)
      .input('ma_binh_luan', sql.Int, report.ma_binh_luan)
      .query(`
        UPDATE BAO_CAO_VI_PHAM
        SET trang_thai = 'resolved', ket_qua_xu_ly = @ket_qua,
            ma_nguoi_xu_ly = @me, ngay_xu_ly = SYSUTCDATETIME()
        WHERE trang_thai = 'pending'
          AND ((@ma_tai_lieu IS NOT NULL AND ma_tai_lieu = @ma_tai_lieu)
            OR (@ma_binh_luan IS NOT NULL AND ma_binh_luan = @ma_binh_luan))
      `);

    await writeAuditLog(txExecutor, {
      userId: me.ma_nguoi_dung,
      action: `RESOLVE_REPORT_${hanhDong.toUpperCase()}`,
      entityType: report.loai_doi_tuong,
      entityId: report.ma_tai_lieu || report.ma_binh_luan,
      detail: `Xử lý báo cáo #${maBaoCao}: ${ketQua} (đóng ${closed.rowsAffected[0]} báo cáo)`
    });

    // Thông báo nhắc nhở/cảnh cáo đến người có nội dung bị ẩn hoặc xóa (UC9.4)
    if (ownerId && hanhDong !== 'keep' && maTaiLieuThongBao) {
      const target = report.loai_doi_tuong === 'tai_lieu' ? `Tài liệu "${tieuDe}"` : `Bình luận của bạn trong "${tieuDe}"`;
      await createNotification(txExecutor, {
        userId: ownerId,
        type: 'reported_hidden',
        title: 'Nội dung của bạn đã bị xử lý vi phạm',
        content: `${target} đã bị ${hanhDong === 'hide' ? 'ẩn' : 'xóa'} sau khi Moderator xem xét báo cáo vi phạm.${ghiChu ? ` Ghi chú: ${ghiChu}` : ''}`,
        refType: 'bao_cao',
        refId: maTaiLieuThongBao
      });
    }

    // Thông báo phản hồi kết quả xử lý báo cáo cho người báo cáo (UC9.4)
    const targetLabel = report.loai_doi_tuong === 'tai_lieu'
      ? `tài liệu "${tieuDe}"`
      : `bình luận trong tài liệu "${tieuDe}"`;
    for (const reporterId of reporterIds) {
      if (reporterId && reporterId !== ownerId) {
        await createNotification(txExecutor, {
          userId: reporterId,
          type: 'report_resolved',
          title: 'Báo cáo vi phạm của bạn đã được xử lý',
          content: `Báo cáo về ${targetLabel} đã được kiểm duyệt viên xử lý. Kết quả: ${ketQua}.`,
          refType: 'bao_cao',
          refId: maBaoCao
        });
      }
    }

    await transaction.commit();

    res.json({
      message: `Đã xử lý: ${RESOLVE_TEXT[hanhDong]}`,
      so_bao_cao_da_dong: closed.rowsAffected[0]
    });
  } catch (err) {
    if (transaction) {
      try { await transaction.rollback(); } catch (_) { /* đã rollback */ }
    }
    next(err);
  }
});

/* ================================================================== */
/* 7. WEB ADMIN — QUẢN LÝ DANH MỤC: MÔN HỌC & LOẠI TÀI LIỆU (Admin)    */
/* ================================================================== */

router.get('/admin/subjects', ...adminOnly, async (req, res, next) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query(`
      SELECT mh.*, th.ten_truong,
             (SELECT COUNT(*) FROM TAI_LIEU t WHERE t.ma_mon_hoc = mh.ma_mon_hoc AND t.da_xoa = 0) AS so_tai_lieu
      FROM MON_HOC mh
      INNER JOIN TRUONG_HOC th ON mh.ma_truong = th.ma_truong
      ORDER BY th.ten_truong, mh.ten_mon
    `);
    res.json({ items: result.recordset });
  } catch (err) {
    next(err);
  }
});

function readSubjectBody(body) {
  const maTruong = toPositiveInt(body?.ma_truong);
  const tenMon = String(body?.ten_mon || '').trim();
  const maCode = body?.ma_code_mon ? String(body.ma_code_mon).trim().toUpperCase() : null;
  if (!maTruong) return { error: 'Vui lòng chọn trường' };
  if (!tenMon) return { error: 'Tên môn học không được để trống' };
  if (tenMon.length > 255) return { error: 'Tên môn học tối đa 255 ký tự' };
  if (maCode && maCode.length > 50) return { error: 'Mã môn tối đa 50 ký tự' };
  return { maTruong, tenMon, maCode };
}

async function subjectDuplicated(pool, { maTruong, tenMon, maCode }, excludeId = 0) {
  const r = await pool.request()
    .input('ma_truong', sql.Int, maTruong)
    .input('ten_mon', sql.NVarChar(255), tenMon)
    .input('ma_code', sql.VarChar(50), maCode)
    .input('exclude', sql.Int, excludeId)
    .query(`SELECT 1 AS x FROM MON_HOC
            WHERE ma_truong = @ma_truong AND ma_mon_hoc <> @exclude
              AND (ten_mon = @ten_mon OR (@ma_code IS NOT NULL AND ma_code_mon = @ma_code))`);
  return r.recordset.length > 0;
}

router.post('/admin/subjects', ...adminOnly, async (req, res, next) => {
  try {
    const data = readSubjectBody(req.body);
    if (data.error) return badRequest(res, data.error);

    const pool = await poolPromise;
    if (await subjectDuplicated(pool, data)) {
      return res.status(409).json({ message: 'Môn học (tên hoặc mã) đã tồn tại trong trường này' });
    }
    const r = await pool.request()
      .input('ma_truong', sql.Int, data.maTruong)
      .input('ma_code', sql.VarChar(50), data.maCode)
      .input('ten_mon', sql.NVarChar(255), data.tenMon)
      .query(`INSERT INTO MON_HOC (ma_truong, ma_code_mon, ten_mon)
              OUTPUT INSERTED.* VALUES (@ma_truong, @ma_code, @ten_mon)`);

    await writeAuditLog(pool, {
      userId: req.currentUser.ma_nguoi_dung, action: 'CREATE_SUBJECT', entityType: 'mon_hoc',
      entityId: r.recordset[0].ma_mon_hoc, detail: `Thêm môn học: ${data.tenMon}`
    });
    res.status(201).json(r.recordset[0]);
  } catch (err) {
    next(err);
  }
});

router.put('/admin/subjects/:id', ...adminOnly, async (req, res, next) => {
  try {
    const id = toPositiveInt(req.params.id);
    if (!id) return badRequest(res, 'Mã môn học không hợp lệ');
    const data = readSubjectBody(req.body);
    if (data.error) return badRequest(res, data.error);

    const pool = await poolPromise;
    if (await subjectDuplicated(pool, data, id)) {
      return res.status(409).json({ message: 'Môn học (tên hoặc mã) đã tồn tại trong trường này' });
    }
    const r = await pool.request()
      .input('id', sql.Int, id)
      .input('ma_truong', sql.Int, data.maTruong)
      .input('ma_code', sql.VarChar(50), data.maCode)
      .input('ten_mon', sql.NVarChar(255), data.tenMon)
      .query(`UPDATE MON_HOC SET ma_truong = @ma_truong, ma_code_mon = @ma_code, ten_mon = @ten_mon
              OUTPUT INSERTED.* WHERE ma_mon_hoc = @id`);
    if (!r.recordset[0]) return res.status(404).json({ message: 'Không tìm thấy môn học' });

    await writeAuditLog(pool, {
      userId: req.currentUser.ma_nguoi_dung, action: 'UPDATE_SUBJECT', entityType: 'mon_hoc',
      entityId: id, detail: `Cập nhật môn học: ${data.tenMon}`
    });
    res.json(r.recordset[0]);
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/subjects/:id', ...adminOnly, async (req, res, next) => {
  try {
    const id = toPositiveInt(req.params.id);
    if (!id) return badRequest(res, 'Mã môn học không hợp lệ');

    const pool = await poolPromise;
    const used = await pool.request().input('id', sql.Int, id)
      .query('SELECT COUNT(*) AS n FROM TAI_LIEU WHERE ma_mon_hoc = @id');
    if (used.recordset[0].n > 0) {
      return res.status(409).json({ message: `Không thể xóa: đang có ${used.recordset[0].n} tài liệu thuộc môn này` });
    }
    const r = await pool.request().input('id', sql.Int, id)
      .query('DELETE FROM MON_HOC OUTPUT DELETED.ten_mon WHERE ma_mon_hoc = @id');
    if (!r.recordset[0]) return res.status(404).json({ message: 'Không tìm thấy môn học' });

    await writeAuditLog(pool, {
      userId: req.currentUser.ma_nguoi_dung, action: 'DELETE_SUBJECT', entityType: 'mon_hoc',
      entityId: id, detail: `Xóa môn học: ${r.recordset[0].ten_mon}`
    });
    res.json({ message: 'Đã xóa môn học' });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/doc-types', ...adminOnly, async (req, res, next) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query(`
      SELECT lt.*,
             (SELECT COUNT(*) FROM TAI_LIEU t WHERE t.ma_loai_tai_lieu = lt.ma_loai AND t.da_xoa = 0) AS so_tai_lieu
      FROM LOAI_TAI_LIEU lt ORDER BY lt.ten_loai
    `);
    res.json({ items: result.recordset });
  } catch (err) {
    next(err);
  }
});

function readDocTypeBody(body) {
  const tenLoai = String(body?.ten_loai || '').trim();
  const moTa = body?.mo_ta ? String(body.mo_ta).trim() : null;
  const dangSuDung = body?.dang_su_dung === undefined ? true : !!body.dang_su_dung;
  if (!tenLoai) return { error: 'Tên loại tài liệu không được để trống' };
  if (tenLoai.length > 100) return { error: 'Tên loại tối đa 100 ký tự' };
  if (moTa && moTa.length > 500) return { error: 'Mô tả tối đa 500 ký tự' };
  return { tenLoai, moTa, dangSuDung };
}

router.post('/admin/doc-types', ...adminOnly, async (req, res, next) => {
  try {
    const data = readDocTypeBody(req.body);
    if (data.error) return badRequest(res, data.error);

    const pool = await poolPromise;
    const dup = await pool.request().input('ten', sql.NVarChar(100), data.tenLoai)
      .query('SELECT 1 AS x FROM LOAI_TAI_LIEU WHERE ten_loai = @ten');
    if (dup.recordset.length) return res.status(409).json({ message: 'Loại tài liệu đã tồn tại' });

    const r = await pool.request()
      .input('ten', sql.NVarChar(100), data.tenLoai)
      .input('mo_ta', sql.NVarChar(500), data.moTa)
      .input('dsd', sql.Bit, data.dangSuDung)
      .query(`INSERT INTO LOAI_TAI_LIEU (ten_loai, mo_ta, dang_su_dung)
              OUTPUT INSERTED.* VALUES (@ten, @mo_ta, @dsd)`);

    await writeAuditLog(pool, {
      userId: req.currentUser.ma_nguoi_dung, action: 'CREATE_DOC_TYPE', entityType: 'loai_tai_lieu',
      entityId: r.recordset[0].ma_loai, detail: `Thêm loại tài liệu: ${data.tenLoai}`
    });
    res.status(201).json(r.recordset[0]);
  } catch (err) {
    next(err);
  }
});

router.put('/admin/doc-types/:id', ...adminOnly, async (req, res, next) => {
  try {
    const id = toPositiveInt(req.params.id);
    if (!id) return badRequest(res, 'Mã loại không hợp lệ');
    const data = readDocTypeBody(req.body);
    if (data.error) return badRequest(res, data.error);

    const pool = await poolPromise;
    const dup = await pool.request().input('ten', sql.NVarChar(100), data.tenLoai).input('id', sql.Int, id)
      .query('SELECT 1 AS x FROM LOAI_TAI_LIEU WHERE ten_loai = @ten AND ma_loai <> @id');
    if (dup.recordset.length) return res.status(409).json({ message: 'Loại tài liệu đã tồn tại' });

    const r = await pool.request()
      .input('id', sql.Int, id)
      .input('ten', sql.NVarChar(100), data.tenLoai)
      .input('mo_ta', sql.NVarChar(500), data.moTa)
      .input('dsd', sql.Bit, data.dangSuDung)
      .query(`UPDATE LOAI_TAI_LIEU SET ten_loai = @ten, mo_ta = @mo_ta, dang_su_dung = @dsd
              OUTPUT INSERTED.* WHERE ma_loai = @id`);
    if (!r.recordset[0]) return res.status(404).json({ message: 'Không tìm thấy loại tài liệu' });

    await writeAuditLog(pool, {
      userId: req.currentUser.ma_nguoi_dung, action: 'UPDATE_DOC_TYPE', entityType: 'loai_tai_lieu',
      entityId: id, detail: `Cập nhật loại tài liệu: ${data.tenLoai}`
    });
    res.json(r.recordset[0]);
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/doc-types/:id', ...adminOnly, async (req, res, next) => {
  try {
    const id = toPositiveInt(req.params.id);
    if (!id) return badRequest(res, 'Mã loại không hợp lệ');

    const pool = await poolPromise;
    const used = await pool.request().input('id', sql.Int, id)
      .query('SELECT COUNT(*) AS n FROM TAI_LIEU WHERE ma_loai_tai_lieu = @id');

    // Đang được dùng → chỉ ngừng sử dụng, không xóa cứng
    if (used.recordset[0].n > 0) {
      await pool.request().input('id', sql.Int, id)
        .query('UPDATE LOAI_TAI_LIEU SET dang_su_dung = 0 WHERE ma_loai = @id');
      return res.json({ message: `Loại đang có ${used.recordset[0].n} tài liệu nên đã chuyển sang "Ngừng sử dụng"` });
    }

    const r = await pool.request().input('id', sql.Int, id)
      .query('DELETE FROM LOAI_TAI_LIEU OUTPUT DELETED.ten_loai WHERE ma_loai = @id');
    if (!r.recordset[0]) return res.status(404).json({ message: 'Không tìm thấy loại tài liệu' });

    await writeAuditLog(pool, {
      userId: req.currentUser.ma_nguoi_dung, action: 'DELETE_DOC_TYPE', entityType: 'loai_tai_lieu',
      entityId: id, detail: `Xóa loại tài liệu: ${r.recordset[0].ten_loai}`
    });
    res.json({ message: 'Đã xóa loại tài liệu' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
module.exports._internal = { filterBannedWords, escapeLike, REPORT_HIDE_THRESHOLD };