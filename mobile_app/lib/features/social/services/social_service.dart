import 'dart:convert';
import 'package:http/http.dart' as http;
import '../models/comment_model.dart';
import '../models/rating_model.dart';
import '../models/report_model.dart';
import 'search_service.dart' show kApiBaseUrl, SearchService;

/// Service gọi các API cần xác thực: bình luận, đánh giá, báo cáo vi phạm.
/// Khớp với backend/routes/social.js
class SocialService {
  Future<Map<String, String>> _authHeaders() async {
    final token = await SearchService.getIdToken();
    if (token == null) {
      throw Exception('Bạn cần đăng nhập để thực hiện thao tác này');
    }
    return {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer $token',
    };
  }

  // ---------------- Bình luận ----------------

  Future<List<CommentModel>> getComments(int maTaiLieu) async {
    final uri = Uri.parse('$kApiBaseUrl/documents/$maTaiLieu/comments');
    final res = await http.get(uri);
    if (res.statusCode != 200) {
      throw Exception('Lỗi tải bình luận: ${res.statusCode}');
    }
    final list = jsonDecode(res.body) as List<dynamic>;
    return list.map((e) => CommentModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<CommentModel> postComment(int maTaiLieu, CommentModel comment) async {
    final headers = await _authHeaders();
    final uri = Uri.parse('$kApiBaseUrl/documents/$maTaiLieu/comments');
    final res = await http.post(uri, headers: headers, body: jsonEncode(comment.toRequestJson()));
    if (res.statusCode != 201) {
      throw Exception('Lỗi đăng bình luận: ${res.statusCode} ${res.body}');
    }
    return CommentModel.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
  }

  Future<void> deleteComment(int maBinhLuan) async {
    final headers = await _authHeaders();
    final uri = Uri.parse('$kApiBaseUrl/comments/$maBinhLuan');
    final res = await http.delete(uri, headers: headers);
    if (res.statusCode != 200) {
      throw Exception('Lỗi xóa bình luận: ${res.statusCode} ${res.body}');
    }
  }

  // ---------------- Đánh giá sao ----------------

  Future<void> postRating(int maTaiLieu, RatingModel rating) async {
    final headers = await _authHeaders();
    final uri = Uri.parse('$kApiBaseUrl/documents/$maTaiLieu/ratings');
    final res = await http.post(uri, headers: headers, body: jsonEncode(rating.toRequestJson()));
    if (res.statusCode != 201) {
      throw Exception('Lỗi đánh giá: ${res.statusCode} ${res.body}');
    }
  }

  // ---------------- Báo cáo vi phạm ----------------

  Future<void> postReport(ReportModel report) async {
    final headers = await _authHeaders();
    final uri = Uri.parse('$kApiBaseUrl/reports');
    final res = await http.post(uri, headers: headers, body: jsonEncode(report.toRequestJson()));
    if (res.statusCode != 201) {
      throw Exception('Lỗi gửi báo cáo: ${res.statusCode} ${res.body}');
    }
  }
}
