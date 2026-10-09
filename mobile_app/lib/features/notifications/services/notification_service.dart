import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';

import '../../../core/api_client.dart';
import '../models/notification_model.dart';

class NotificationService {
  static final NotificationService _instance = NotificationService._internal();
  factory NotificationService() => _instance;
  NotificationService._internal();

  final ApiClient _client = ApiClient();

  // ValueNotifier để các Widget (như Badge ở BottomBar và AppBar) lắng nghe thay đổi
  final ValueNotifier<int> unreadCountNotifier = ValueNotifier<int>(2);

  // Danh sách thông báo mẫu (Mock fallback) khi người dùng lách qua màn hình Login
  List<NotificationModel> _mockNotifications = [
    NotificationModel(
      maThongBao: 101,
      maNguoiDung: 1,
      loaiThongBao: 'approved',
      tieuDe: 'Tài liệu đã được phê duyệt thành công 🎉',
      noiDung: 'Tài liệu "Đề thi giữa kỳ môn Lập trình thiết bị di động 2026" của bạn đã được kiểm duyệt và công khai cho mọi người.',
      loaiThamChieu: 'tai_lieu',
      maThamChieu: 1, // Deep-link tới tài liệu ID = 1
      daDoc: false,
      ngayTao: DateTime.now().subtract(const Duration(minutes: 15)),
    ),
    NotificationModel(
      maThongBao: 102,
      maNguoiDung: 1,
      loaiThongBao: 'new_comment',
      tieuDe: 'Bình luận mới về tài liệu của bạn 💬',
      noiDung: 'Sinh viên Nguyễn Văn Nam vừa bình luận: "Tài liệu rất chi tiết, có đáp án rõ ràng, cảm ơn bạn nhiều nhé!"',
      loaiThamChieu: 'tai_lieu',
      maThamChieu: 1, // Deep-link tới tài liệu ID = 1
      daDoc: false,
      ngayTao: DateTime.now().subtract(const Duration(hours: 2)),
    ),
    NotificationModel(
      maThongBao: 103,
      maNguoiDung: 1,
      loaiThongBao: 'admin_announcement',
      tieuDe: 'Thông báo từ Ban Quản Trị Hệ Thống 📢',
      noiDung: 'Hệ thống Student Docs vừa cập nhật tính năng mới: Tìm kiếm nâng cao, Đọc offline và Góp ý trực tiếp từ sinh viên.',
      loaiThamChieu: 'none',
      maThamChieu: null,
      daDoc: true,
      ngayTao: DateTime.now().subtract(const Duration(days: 1)),
    ),
    NotificationModel(
      maThongBao: 104,
      maNguoiDung: 1,
      loaiThongBao: 'reported_hidden',
      tieuDe: 'Cảnh báo: Tài liệu bị tạm ẩn do báo cáo ⚠️',
      noiDung: 'Tài liệu "Slide bài giảng tóm tắt" tạm thời bị ẩn do nghi vấn trùng lặp nội dung. Đội ngũ kiểm duyệt đang tiến hành xác minh.',
      loaiThamChieu: 'tai_lieu',
      maThamChieu: 2,
      daDoc: true,
      ngayTao: DateTime.now().subtract(const Duration(days: 2)),
    ),
    NotificationModel(
      maThongBao: 105,
      maNguoiDung: 1,
      loaiThongBao: 'rejected',
      tieuDe: 'Tài liệu chưa đủ điều kiện duyệt ❌',
      noiDung: 'Tài liệu "Tài liệu chưa đặt tên" bị từ chối do file bị mờ và thiếu phần mô tả môn học tương ứng.',
      loaiThamChieu: 'none',
      maThamChieu: null,
      daDoc: true,
      ngayTao: DateTime.now().subtract(const Duration(days: 3)),
    ),
  ];

  Future<String?> _getToken() async {
    try {
      final user = FirebaseAuth.instance.currentUser;
      if (user != null) {
        return await user.getIdToken();
      }
    } catch (_) {}
    return null;
  }

  /// Lấy danh sách thông báo in-app
  Future<List<NotificationModel>> fetchNotifications({bool unreadOnly = false}) async {
    final token = await _getToken();

    if (token != null) {
      try {
        final path = unreadOnly ? '/notifications?unreadOnly=true' : '/notifications';
        final res = await _client.get(path, token: token);
        final items = res['items'] as List<dynamic>? ?? [];
        final list = items.map((e) => NotificationModel.fromJson(e as Map<String, dynamic>)).toList();
        
        final unread = res['unread_count'] as int? ?? list.where((n) => !n.daDoc).length;
        unreadCountNotifier.value = unread;
        return list;
      } catch (e) {
        debugPrint('[NOTIFICATION SERVICE] Dùng fallback do API lỗi: $e');
      }
    }

    // Fallback Mock data khi chưa login hoặc backend chưa chạy
    final result = unreadOnly
        ? _mockNotifications.where((n) => !n.daDoc).toList()
        : List<NotificationModel>.from(_mockNotifications);
    
    unreadCountNotifier.value = _mockNotifications.where((n) => !n.daDoc).length;
    return result;
  }

  /// Lấy số thông báo chưa đọc
  Future<int> getUnreadCount() async {
    final token = await _getToken();
    if (token != null) {
      try {
        final res = await _client.get('/notifications/unread-count', token: token);
        final count = res['unread_count'] as int? ?? 0;
        unreadCountNotifier.value = count;
        return count;
      } catch (_) {}
    }

    final count = _mockNotifications.where((n) => !n.daDoc).length;
    unreadCountNotifier.value = count;
    return count;
  }

  /// Đánh dấu 1 thông báo là đã đọc
  Future<void> markAsRead(int notificationId) async {
    // Cập nhật local trước
    final index = _mockNotifications.indexWhere((n) => n.maThongBao == notificationId);
    if (index != -1) {
      _mockNotifications[index].daDoc = true;
      unreadCountNotifier.value = _mockNotifications.where((n) => !n.daDoc).length;
    }

    final token = await _getToken();
    if (token != null) {
      try {
        await _client.patch('/notifications/$notificationId/read', token: token);
      } catch (e) {
        debugPrint('[NOTIFICATION SERVICE] markAsRead API error: $e');
      }
    }
  }

  /// Đánh dấu tất cả thông báo là đã đọc
  Future<void> markAllAsRead() async {
    for (var n in _mockNotifications) {
      n.daDoc = true;
    }
    unreadCountNotifier.value = 0;

    final token = await _getToken();
    if (token != null) {
      try {
        await _client.patch('/notifications/read-all', token: token);
      } catch (e) {
        debugPrint('[NOTIFICATION SERVICE] markAllAsRead API error: $e');
      }
    }
  }
}