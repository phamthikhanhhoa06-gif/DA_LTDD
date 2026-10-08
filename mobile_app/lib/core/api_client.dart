import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import 'app_config.dart';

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
    return _send(
      () => http.get(
        _uri(path),
        headers: _headers(token),
      ),
    );
  }

  Future<Map<String, dynamic>> post(
    String path, {
    Map<String, dynamic>? body,
    String? token,
  }) {
    return _send(
      () => http.post(
        _uri(path),
        headers: _headers(token),
        body: jsonEncode(body ?? {}),
      ),
    );
  }

  Future<Map<String, dynamic>> put(
    String path, {
    Map<String, dynamic>? body,
    String? token,
  }) {
    return _send(
      () => http.put(
        _uri(path),
        headers: _headers(token),
        body: jsonEncode(body ?? {}),
      ),
    );
  }

  Future<Map<String, dynamic>> patch(
    String path, {
    Map<String, dynamic>? body,
    String? token,
  }) {
    return _send(
      () => http.patch(
        _uri(path),
        headers: _headers(token),
        body: jsonEncode(body ?? {}),
      ),
    );
  }

  Future<Map<String, dynamic>> delete(String path, {String? token}) {
    return _send(
      () => http.delete(
        _uri(path),
        headers: _headers(token),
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

    return _send(() async {
      final request = http.MultipartRequest('POST', _uri(path));

      // Không set Content-Type thủ công, http tự thêm boundary cho multipart
      request.headers['Authorization'] = 'Bearer $token';

      request.files.add(
        await http.MultipartFile.fromPath(fieldName, file.path),
      );

      final streamed = await request.send();

      return http.Response.fromStream(streamed);
    });
  }

  // ---------------------------------------------------------------
  // Helper dùng chung
  // ---------------------------------------------------------------

  Uri _uri(String path) => Uri.parse('$baseUrl$path');

  Map<String, String> _headers(String? token) {
    return {
      'Content-Type': 'application/json; charset=utf-8',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  /// Gom toàn bộ xử lý timeout + lỗi mạng về một chỗ.
  Future<Map<String, dynamic>> _send(
    Future<http.Response> Function() action,
  ) async {
    try {
      final response = await action().timeout(_timeout);

      return _handleResponse(response);
    } on SocketException {
      throw ApiException(
        0,
        'Không kết nối được server. Kiểm tra backend đã chạy chưa.',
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

      // Trường hợp backend trả về mảng hoặc kiểu khác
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