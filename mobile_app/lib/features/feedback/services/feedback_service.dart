import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;

import '../../../core/api_client.dart';
import '../../../core/app_config.dart';
import '../models/feedback_model.dart';

class FeedbackService {
  final ApiClient _client = ApiClient();

  static const int _maxImageBytes = 5 * 1024 * 1024; // 5MB
  static const Duration _timeout = Duration(seconds: 20);

  Future<String> _requireToken({bool forceRefresh = false}) async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) {
      throw ApiException(401, 'Bạn cần đăng nhập để gửi góp ý');
    }
    final token = await user.getIdToken(forceRefresh);
    if (token == null || token.isEmpty) {
      throw ApiException(401, 'Không lấy được phiên đăng nhập Firebase');
    }
    return token;
  }

  /// Gửi góp ý / phản hồi lên server (UC-D05, UC-D06: hỗ trợ đính kèm ảnh ≤ 5MB)
  Future<Map<String, dynamic>> submitFeedback({
    required String loaiVanDe,
    String? tieuDe,
    required String moTa,
    File? imageFile,
  }) async {
    if (imageFile != null) {
      if (!await imageFile.exists()) {
        throw ApiException(0, 'Không tìm thấy file ảnh đã chọn');
      }
      final length = await imageFile.length();
      if (length > _maxImageBytes) {
        throw ApiException(400, 'Ảnh đính kèm vượt quá 5MB. Vui lòng chọn ảnh nhỏ hơn.');
      }
    }

    Future<http.Response> sendRequest(String token) async {
      final uri = Uri.parse('${AppConfig.apiBaseUrl}/feedback');
      final request = http.MultipartRequest('POST', uri);
      request.headers['Authorization'] = 'Bearer $token';

      request.fields['loai_van_de'] = loaiVanDe;
      if (tieuDe != null && tieuDe.isNotEmpty) {
        request.fields['tieu_de'] = tieuDe;
      }
      request.fields['mo_ta'] = moTa;

      if (imageFile != null) {
        request.files.add(
          await http.MultipartFile.fromPath('image', imageFile.path),
        );
      }

      final streamed = await request.send().timeout(_timeout);
      return http.Response.fromStream(streamed);
    }

    try {
      final token = await _requireToken();
      var response = await sendRequest(token);

      if (response.statusCode == 401) {
        final freshToken = await _requireToken(forceRefresh: true);
        response = await sendRequest(freshToken);
      }

      final decoded = response.body.isNotEmpty
          ? jsonDecode(utf8.decode(response.bodyBytes))
          : <String, dynamic>{};

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return {
          'success': true,
          'message': (decoded is Map ? decoded['message']?.toString() : null) ??
              'Gửi góp ý thành công! Cảm ơn đóng góp của bạn.',
        };
      }

      final errMsg = (decoded is Map ? decoded['message']?.toString() : null) ??
          'Không thể gửi góp ý (${response.statusCode})';
      throw ApiException(response.statusCode, errMsg);
    } on ApiException {
      rethrow;
    } on SocketException {
      throw ApiException(0, 'Mất kết nối mạng. Vui lòng kiểm tra kết nối và thử lại.');
    } on TimeoutException {
      throw ApiException(0, 'Máy chủ không phản hồi (timeout). Vui lòng thử lại.');
    }
  }

  /// Lấy danh sách góp ý của tôi (gọi API thực tế)
  Future<List<FeedbackModel>> getMyFeedback() async {
    final token = await _requireToken();
    final res = await _client.get('/feedback/my', token: token);
    final items = res['items'] as List<dynamic>? ?? [];
    return items
        .map((e) => FeedbackModel.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }
}
