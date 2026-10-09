import 'dart:io';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../../../core/api_client.dart';
import '../../../core/app_config.dart';
import '../models/feedback_model.dart';

class FeedbackService {
  final ApiClient _client = ApiClient();

  // Mock list cho chế độ lách qua login / demo offline
  final List<FeedbackModel> _mockFeedbackList = [
    FeedbackModel(
      maGopY: 1,
      maNguoiDung: 1,
      loaiVanDe: 'Báo lỗi ứng dụng',
      tieuDe: 'Lỗi giật lag khi mở file PDF dung lượng lớn',
      moTa: 'Khi xem tài liệu PDF trên 20 trang bằng trình đọc tích hợp thì có hiện tượng giật nhẹ.',
      trangThai: 'resolved',
      phanHoiAdmin: 'Đội ngũ kỹ thuật đã tối ưu hóa bộ nhớ đệm (cache) cho trình đọc PDF trong bản cập nhật này. Cảm ơn bạn!',
      tenNguoiPhanHoi: 'Quản trị viên',
      ngayTao: DateTime.now().subtract(const Duration(days: 4)),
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

  /// Gửi góp ý / phản hồi lên server (hỗ trợ đính kèm ảnh File)
  Future<Map<String, dynamic>> submitFeedback({
    required String loaiVanDe,
    String? tieuDe,
    required String moTa,
    File? imageFile,
  }) async {
    final token = await _getToken();

    if (token != null) {
      try {
        final uri = Uri.parse('${AppConfig.apiBaseUrl}/feedback');
        final request = http.MultipartRequest('POST', uri);
        request.headers['Authorization'] = 'Bearer $token';

        request.fields['loai_van_de'] = loaiVanDe;
        if (tieuDe != null && tieuDe.isNotEmpty) {
          request.fields['tieu_de'] = tieuDe;
        }
        request.fields['mo_ta'] = moTa;

        if (imageFile != null && await imageFile.exists()) {
          request.files.add(
            await http.MultipartFile.fromPath('image', imageFile.path),
          );
        }

        final streamed = await request.send();
        final response = await http.Response.fromStream(streamed);

        if (response.statusCode >= 200 && response.statusCode < 300) {
          return {'success': true, 'message': 'Gửi góp ý thành công!'};
        }
      } catch (e) {
        debugPrint('[FEEDBACK SERVICE] Lỗi gửi API, chuyển sang mock: $e');
      }
    }

    // Fallback lưu local mock
    final newId = _mockFeedbackList.length + 1;
    final item = FeedbackModel(
      maGopY: newId,
      maNguoiDung: 1,
      loaiVanDe: loaiVanDe,
      tieuDe: tieuDe,
      moTa: moTa,
      linkHinhAnh: imageFile?.path,
      trangThai: 'pending',
      ngayTao: DateTime.now(),
    );
    _mockFeedbackList.insert(0, item);

    return {
      'success': true,
      'message': 'Gửi góp ý thành công! Đội ngũ kiểm duyệt sẽ phản hồi bạn sớm nhất.'
    };
  }

  /// Lấy danh sách góp ý của tôi
  Future<List<FeedbackModel>> getMyFeedback() async {
    final token = await _getToken();

    if (token != null) {
      try {
        final res = await _client.get('/feedback/my', token: token);
        final items = res['items'] as List<dynamic>? ?? [];
        return items.map((e) => FeedbackModel.fromJson(e as Map<String, dynamic>)).toList();
      } catch (e) {
        debugPrint('[FEEDBACK SERVICE] Dùng mock do lỗi API: $e');
      }
    }

    return List<FeedbackModel>.from(_mockFeedbackList);
  }
}