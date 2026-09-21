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

  ApiClient({
    this.baseUrl = AppConfig.apiBaseUrl,
  });

  Future<Map<String, dynamic>> get(
    String path, {
    String? token,
  }) async {
    try {
      final res = await http
          .get(
            Uri.parse('$baseUrl$path'),
            headers: _headers(token),
          )
          .timeout(_timeout);

      return _handleResponse(res);
    } on SocketException {
      throw ApiException(0, 'Không kết nối được server. Kiểm tra backend đã chạy chưa.');
    } on TimeoutException {
      throw ApiException(0, 'Server không phản hồi (timeout).');
    }
  }

  Future<Map<String, dynamic>> post(
    String path, {
    Map<String, dynamic>? body,
    String? token,
  }) async {
    try {
      final res = await http
          .post(
            Uri.parse('$baseUrl$path'),
            headers: _headers(token),
            body: jsonEncode(body ?? {}),
          )
          .timeout(_timeout);

      return _handleResponse(res);
    } on SocketException {
      throw ApiException(0, 'Không kết nối được server. Kiểm tra backend đã chạy chưa.');
    } on TimeoutException {
      throw ApiException(0, 'Server không phản hồi (timeout).');
    }
  }

  Map<String, String> _headers(String? token) {
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  Map<String, dynamic> _handleResponse(http.Response res) {
    final decoded = res.body.isNotEmpty
        ? jsonDecode(utf8.decode(res.bodyBytes))
        : <String, dynamic>{};

    if (res.statusCode >= 200 && res.statusCode < 300) {
      return decoded as Map<String, dynamic>;
    }

    String message = 'Lỗi API (${res.statusCode})';

    if (decoded is Map<String, dynamic>) {
      // Ưu tiên message, kèm detail nếu backend trả về (backend đã thêm field này)
      final msg = decoded['message']?.toString();
      final detail = decoded['detail']?.toString();

      if (msg != null && msg.isNotEmpty) {
        message = (detail != null && detail.isNotEmpty && detail != msg)
            ? '$msg\n($detail)'
            : msg;
      }
    }

    throw ApiException(res.statusCode, message);
  }
}