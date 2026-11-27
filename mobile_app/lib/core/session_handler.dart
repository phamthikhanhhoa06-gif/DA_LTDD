import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

/// Quản lý hết hạn phiên Firebase Token toàn ứng dụng (UC-D24)
class SessionHandler {
  static final GlobalKey<NavigatorState> navigatorKey =
      GlobalKey<NavigatorState>();

  static bool _isHandlingExpiry = false;

  /// Xử lý khi backend trả về 401 (token không hợp lệ / phiên hết hạn) hoặc 423 (tài khoản bị khóa)
  static Future<void> handleSessionExpired({
    String message = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  }) async {
    if (_isHandlingExpiry) return;
    _isHandlingExpiry = true;

    try {
      await FirebaseAuth.instance.signOut();
    } catch (_) {}

    final navigator = navigatorKey.currentState;
    final context = navigatorKey.currentContext;

    if (context != null && context.mounted) {
      ScaffoldMessenger.maybeOf(context)
        ?..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text(message),
            backgroundColor: Colors.red.shade700,
          ),
        );
    }

    if (navigator != null) {
      navigator.pushNamedAndRemoveUntil('/login', (_) => false);
    }

    // Mở khóa sau một khoảng ngắn để tránh redirect lặp khi nhiều request cùng lỗi 401
    Future.delayed(const Duration(seconds: 2), () {
      _isHandlingExpiry = false;
    });
  }
}
