import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;

import '../../../core/api_client.dart';
import '../../../core/app_config.dart';
import '../models/document_model.dart';
import '../models/comment_model.dart';
import '../models/rating_model.dart';
import '../models/report_model.dart';


class SocialApi {
  final ApiClient _client = ApiClient();

  Future<String> _requireToken() async {
  final user = FirebaseAuth.instance.currentUser;

  if (user == null) {
    throw Exception('Bạn cần đăng nhập để thực hiện thao tác này');
  }

  final token = await user.getIdToken(true);

  if (token == null) {
    throw Exception('Không lấy được Firebase ID Token');
  }

  return token;
}


  Future<List<DocumentModel>> searchDocuments({
    String query = '',
    int? maTruong,
    int? maMonHoc,
    int? maLoai,
    String? namHoc,
    String sort = 'newest', // newest | most_downloaded | top_rated
    int page = 1,
    int limit = 20,
  }) async {
    final params = <String, String>{
      if (query.isNotEmpty) 'q': query,
      if (maTruong != null) 'ma_truong': maTruong.toString(),
      if (maMonHoc != null) 'ma_mon_hoc': maMonHoc.toString(),
      if (maLoai != null) 'ma_loai': maLoai.toString(),
      if (namHoc != null) 'nam_hoc': namHoc,
      'sort': sort,
      'page': page.toString(),
      'limit': limit.toString(),
    };
    final queryString = Uri(queryParameters: params).query;

    final data = await _client.get('/social/documents/search?$queryString');
    final items = data['items'] as List<dynamic>? ?? [];
    return items.map((e) => DocumentModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  // ---------------- Bình luận ----------------

  Future<List<CommentModel>> getComments(int maTaiLieu) async {
    final data = await _client.get('/social/documents/$maTaiLieu/comments');
    final items = data['items'] as List<dynamic>? ?? [];
    return items.map((e) => CommentModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<CommentModel> postComment(int maTaiLieu, CommentModel comment) async {
    final token = await _requireToken();
    final data = await _client.post(
      '/social/documents/$maTaiLieu/comments',
      body: comment.toRequestJson(),
      token: token,
    );
    return CommentModel.fromJson(data);
  }

 
  Future<void> deleteComment(int maBinhLuan) async {
    final token = await _requireToken();
    final uri = Uri.parse('${AppConfig.apiBaseUrl}/social/comments/$maBinhLuan');

    final res = await http.delete(
      uri,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
    );

    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception('Lỗi xóa bình luận (mã ${res.statusCode})');
    }
  }

  // ---------------- Đánh giá sao ----------------

  Future<void> postRating(int maTaiLieu, RatingModel rating) async {
    final token = await _requireToken();
    await _client.post(
      '/social/documents/$maTaiLieu/ratings',
      body: rating.toRequestJson(),
      token: token,
    );
  }

  // ---------------- Báo cáo vi phạm ----------------

  Future<void> postReport(ReportModel report) async {
    final token = await _requireToken();
    await _client.post(
      '/social/reports',
      body: report.toRequestJson(),
      token: token,
    );
  }
}
