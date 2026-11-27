/**
 * Chống spam tăng lượt xem tài liệu (UC11.4 / UC-D25)
 * Mỗi user (hoặc IP nếu khách) chỉ được tính 1 lượt xem / 1 tài liệu trong vòng 5 phút.
 */

const VIEW_COOLDOWN_MS = 5 * 60 * 1000; // 5 phút
const recentViews = new Map();

// Dọn dẹp định kỳ các entry đã hết hạn để tránh rò rỉ bộ nhớ
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, expiresAt] of recentViews.entries()) {
    if (now >= expiresAt) {
      recentViews.delete(key);
    }
  }
}, 10 * 60 * 1000);

if (typeof cleanupTimer.unref === 'function') {
  cleanupTimer.unref();
}

/**
 * Kiểm tra và ghi nhận lượt xem cho cặp (viewerKey, documentId).
 * Trả về true nếu hợp lệ để tăng lượt xem, false nếu đang trong thời gian chờ 5 phút.
 */
function shouldIncrementView(viewerKey, documentId) {
  const safeKey = String(viewerKey || 'anonymous').trim();
  const mapKey = `${safeKey}:${documentId}`;
  const now = Date.now();
  const expiresAt = recentViews.get(mapKey);

  if (expiresAt && now < expiresAt) {
    return false;
  }

  recentViews.set(mapKey, now + VIEW_COOLDOWN_MS);
  return true;
}

/**
 * Rút trích khóa định danh người xem từ request (ưu tiên UID Firebase / userId, fallback IP)
 */
function extractViewerKey(req) {
  if (req.currentUser?.ma_nguoi_dung) {
    return `user:${req.currentUser.ma_nguoi_dung}`;
  }
  if (req.firebaseToken?.uid) {
    return `uid:${req.firebaseToken.uid}`;
  }
  const forwarded = req.headers?.['x-forwarded-for'];
  const ip = typeof forwarded === 'string' && forwarded.trim()
    ? forwarded.split(',')[0].trim()
    : (req.ip || req.socket?.remoteAddress || 'unknown');
  return `ip:${ip}`;
}

module.exports = {
  VIEW_COOLDOWN_MS,
  shouldIncrementView,
  extractViewerKey,
  _clearForTest: () => recentViews.clear()
};
