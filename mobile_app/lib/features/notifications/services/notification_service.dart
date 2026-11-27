import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';

import '../../../core/api_client.dart';
import '../models/notification_model.dart';

class NotificationPageResult {
  final List<NotificationModel> items;
  final int page;
  final int total;
  final int unreadCount;
  final bool hasMore;

  const NotificationPageResult({
    required this.items,
    required this.page,
    required this.total,
    required this.unreadCount,
    required this.hasMore,
  });
}

class NotificationService {
  static final NotificationService _instance = NotificationService._internal();
  factory NotificationService() => _instance;
  NotificationService._internal();

  final ApiClient _client = ApiClient();

  /// ValueNotifier để Badge chuông thông báo tự động cập nhật (UC9.1 / UC-D02)
  final ValueNotifier<int> unreadCountNotifier = ValueNotifier<int>(0);

  Future<String> _requireToken() async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) {
      throw ApiException(401, 'Bạn cần đăng nhập để xem thông báo');
    }
    final token = await user.getIdToken();
    if (token == null || token.isEmpty) {
      throw ApiException(401, 'Không lấy được phiên đăng nhập Firebase');
    }
    return token;
  }

  Future<String?> _optionalToken() async {
    try {
      return await FirebaseAuth.instance.currentUser?.getIdToken();
    } catch (_) {
      return null;
    }
  }

  /// Đặt lại badge khi đăng xuất
  void resetUnreadCount() {
    unreadCountNotifier.value = 0;
  }

  int _toInt(dynamic value, int fallback) {
    if (value is int) return value;
    if (value is num) return value.toInt();
    if (value != null) {
      return int.tryParse(value.toString()) ?? fallback;
    }
    return fallback;
  }

  /// Lấy danh sách thông báo có phân trang & lọc (UC9.1 / UC-D01)
  Future<NotificationPageResult> fetchNotificationsPage({
    int page = 1,
    int limit = 20,
    bool unreadOnly = false,
    String? category,
  }) async {
    final token = await _requireToken();

    final params = <String, String>{
      'page': page.toString(),
      'limit': limit.toString(),
      if (unreadOnly) 'unreadOnly': 'true',
      if (category != null && category.isNotEmpty && category != 'all')
        'category': category,
    };
    final query = Uri(queryParameters: params).query;

    final res = await _client.get('/notifications?$query', token: token);
    final rawItems = res['items'] as List<dynamic>? ?? [];
    final items = rawItems
        .map((e) => NotificationModel.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();

    final total = _toInt(res['total'], items.length);
    final unreadCount = _toInt(
      res['unread_count'],
      items.where((n) => !n.daDoc).length,
    );
    final hasMore = res['has_more'] == true || (page * limit < total);

    unreadCountNotifier.value = unreadCount;

    return NotificationPageResult(
      items: items,
      page: _toInt(res['page'], page),
      total: total,
      unreadCount: unreadCount,
      hasMore: hasMore,
    );
  }

  /// Wrapper tương thích ngược trả về `List<NotificationModel>`
  Future<List<NotificationModel>> fetchNotifications({
    bool unreadOnly = false,
  }) async {
    final pageResult = await fetchNotificationsPage(
      page: 1,
      limit: 20,
      unreadOnly: unreadOnly,
    );
    return pageResult.items;
  }

  /// Lấy số thông báo chưa đọc (UC9.1 / UC-D02)
  Future<int> getUnreadCount() async {
    final token = await _optionalToken();
    if (token == null) {
      unreadCountNotifier.value = 0;
      return 0;
    }

    try {
      final res = await _client.get('/notifications/unread-count', token: token);
      final count = _toInt(res['unread_count'], 0);
      unreadCountNotifier.value = count;
      return count;
    } catch (e) {
      debugPrint('[NOTIFICATION SERVICE] getUnreadCount error: $e');
      return unreadCountNotifier.value;
    }
  }

  /// Đánh dấu 1 thông báo là đã đọc (UC9.2 / UC-D03)
  Future<void> markAsRead(int notificationId) async {
    final token = await _requireToken();
    final res = await _client.patch(
      '/notifications/$notificationId/read',
      token: token,
    );

    if (res['unread_count'] != null) {
      unreadCountNotifier.value = _toInt(
        res['unread_count'],
        unreadCountNotifier.value > 0 ? unreadCountNotifier.value - 1 : 0,
      );
    } else if (unreadCountNotifier.value > 0) {
      unreadCountNotifier.value = unreadCountNotifier.value - 1;
    }
  }

  /// Đánh dấu tất cả thông báo là đã đọc (UC9.1 / UC-D03)
  Future<void> markAllAsRead() async {
    final token = await _requireToken();
    await _client.patch('/notifications/read-all', token: token);
    unreadCountNotifier.value = 0;
  }

  /// Kiểm tra tài liệu liên kết còn tồn tại / chưa bị ẩn trước khi deep-link (UC9.2 E1)
  Future<bool> checkDocumentAvailable(int documentId) async {
    final token = await _optionalToken();
    try {
      final res = await _client.get('/documents/$documentId', token: token);
      final doc = res['document'];
      if (doc is! Map) return false;
      final isDeleted = doc['da_xoa'] == true || doc['da_xoa'] == 1;
      final status = doc['trang_thai']?.toString();
      if (isDeleted || status == 'hidden') {
        return false;
      }
      return true;
    } on ApiException catch (e) {
      if (e.statusCode == 404 || e.statusCode == 403) {
        return false;
      }
      rethrow;
    }
  }
}
