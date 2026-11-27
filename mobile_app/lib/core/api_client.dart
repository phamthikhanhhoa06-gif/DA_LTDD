import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;

import 'app_config.dart';
import 'session_handler.dart';

class ApiException implements Exception {
  final int statusCode;
  final String message;

  ApiException(this.statusCode, this.message);

  @override
  String toString() => message;
}

class ApiClient {
  final String baseUrl;

  static const Duration _timeout = Duration(seconds: 15);
  static const int _maxAvatarBytes = 5 * 1024 * 1024; // 5MB

  ApiClient({this.baseUrl = AppConfig.apiBaseUrl});

  // ---------------------------------------------------------------
  // Các method HTTP
  // ---------------------------------------------------------------

  Future<Map<String, dynamic>> get(String path, {String? token}) {
    return _sendWithAuthRetry(
      token: token,
      action: (activeToken) => http.get(
        _uri(path),
        headers: _headers(activeToken),
      ),
    );
  }

  Future<Map<String, dynamic>> post(
    String path, {
    Map<String, dynamic>? body,
    String? token,
  }) {
    return _sendWithAuthRetry(
      token: token,
      action: (activeToken) => http.post(
        _uri(path),
        headers: _headers(activeToken),
        body: jsonEncode(body ?? {}),
      ),
    );
  }

  Future<Map<String, dynamic>> put(
    String path, {
    Map<String, dynamic>? body,
    String? token,
  }) {
    return _sendWithAuthRetry(
      token: token,
      action: (activeToken) => http.put(
        _uri(path),
        headers: _headers(activeToken),
        body: jsonEncode(body ?? {}),
      ),
    );
  }

  Future<Map<String, dynamic>> patch(
    String path, {
    Map<String, dynamic>? body,
    String? token,
  }) {
    return _sendWithAuthRetry(
      token: token,
      action: (activeToken) => http.patch(
        _uri(path),
        headers: _headers(activeToken),
        body: jsonEncode(body ?? {}),
      ),
    );
  }

  Future<Map<String, dynamic>> delete(String path, {String? token}) {
    return _sendWithAuthRetry(
      token: token,
      action: (activeToken) => http.delete(
        _uri(path),
        headers: _headers(activeToken),
      ),
    );
  }

  // ---------------------------------------------------------------
  // Upload ảnh đại diện (multipart/form-data)
  // ---------------------------------------------------------------

  Future<Map<String, dynamic>> uploadAvatar(
    String path,
    File file, {
    required String token,
    String fieldName = 'avatar',
  }) async {
    if (!await file.exists()) {
      throw ApiException(0, 'Không tìm thấy file ảnh đã chọn.');
    }

    final length = await file.length();

    if (length > _maxAvatarBytes) {
      throw ApiException(0, 'Ảnh vượt quá 5MB. Vui lòng chọn ảnh nhỏ hơn.');
    }

    return _sendWithAuthRetry(
      token: token,
      action: (activeToken) async {
        final request = http.MultipartRequest('POST', _uri(path));
        if (activeToken != null) {
          request.headers['Authorization'] = 'Bearer $activeToken';
        }
        request.files.add(
          await http.MultipartFile.fromPath(fieldName, file.path),
        );
        final streamed = await request.send();
        return http.Response.fromStream(streamed);
      },
    );
  }

  // ---------------------------------------------------------------
  // Helper dùng chung + Tự động làm mới phiên Firebase khi 401 (UC-D24)
  // ---------------------------------------------------------------

  Uri _uri(String path) => Uri.parse('$baseUrl$path');

  Map<String, String> _headers(String? token) {
    return {
      'Content-Type': 'application/json; charset=utf-8',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  Future<Map<String, dynamic>> _sendWithAuthRetry({
    required String? token,
    required Future<http.Response> Function(String? activeToken) action,
  }) async {
    try {
      final response = await _execute(() => action(token));

      // UC-D24: Nếu request có token trả về 401 -> thử force-refresh ID Token 1 lần
      if (response.statusCode == 401 && token != null) {
        final user = FirebaseAuth.instance.currentUser;
        if (user != null) {
          try {
            final freshToken = await user.getIdToken(true);
            if (freshToken != null && freshToken.isNotEmpty) {
              final retryResponse = await _execute(() => action(freshToken));
              if (retryResponse.statusCode != 401 && retryResponse.statusCode != 423) {
                return _handleResponse(retryResponse);
              }
              await _triggerSessionExpired(retryResponse.statusCode);
              return _handleResponse(retryResponse);
            }
          } catch (_) {
            await SessionHandler.handleSessionExpired();
          }
        } else {
          await SessionHandler.handleSessionExpired();
        }
      } else if (response.statusCode == 423 && token != null) {
        await _triggerSessionExpired(423);
      }

      return _handleResponse(response);
    } on ApiException {
      rethrow;
    }
  }

  Future<void> _triggerSessionExpired(int statusCode) async {
    final msg = statusCode == 423
        ? 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.'
        : 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    await SessionHandler.handleSessionExpired(message: msg);
  }

  Future<http.Response> _execute(
    Future<http.Response> Function() action,
  ) async {
    try {
      return await action().timeout(_timeout);
    } on SocketException {
      throw ApiException(
        0,
        'Không kết nối được server. Kiểm tra kết nối mạng hoặc backend.',
      );
    } on TimeoutException {
      throw ApiException(0, 'Server không phản hồi (timeout).');
    } on http.ClientException catch (e) {
      throw ApiException(0, 'Lỗi kết nối: ${e.message}');
    } on FormatException {
      throw ApiException(0, 'Server trả về dữ liệu không hợp lệ.');
    }
  }

  Map<String, dynamic> _handleResponse(http.Response response) {
    final dynamic decoded = response.body.isNotEmpty
        ? jsonDecode(utf8.decode(response.bodyBytes))
        : <String, dynamic>{};

    if (response.statusCode >= 200 && response.statusCode < 300) {
      if (decoded is Map<String, dynamic>) {
        return decoded;
      }
      return {'data': decoded};
    }

    var message = 'Lỗi API (${response.statusCode})';

    if (decoded is Map<String, dynamic>) {
      final msg = decoded['message']?.toString();
      final detail = decoded['detail']?.toString();

      if (msg != null && msg.isNotEmpty) {
        message = (detail != null && detail.isNotEmpty && detail != msg)
            ? '$msg\n($detail)'
            : msg;
      }
    }

    throw ApiException(response.statusCode, message);
  }
}
