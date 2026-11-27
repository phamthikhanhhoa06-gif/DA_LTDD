import 'package:firebase_auth/firebase_auth.dart';

import '../../../core/api_client.dart';
import '../models/category_item.dart';
import '../models/comment_model.dart';
import '../models/document_model.dart';
import '../models/json_utils.dart';
import '../models/rating_model.dart';
import '../models/report_model.dart';

/// Gọi các API luồng C: /api/social/*
class SocialApi {
  final ApiClient _client = ApiClient();

  /// Bắt buộc đăng nhập (thao tác ghi: bình luận, đánh giá, báo cáo).
  Future<String> _requireToken() async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) {
      throw ApiException(401, 'Bạn cần đăng nhập để thực hiện thao tác này');
    }
    final token = await user.getIdToken();
    if (token == null) {
      throw ApiException(401, 'Không lấy được Firebase ID Token');
    }
    return token;
  }

  /// Không bắt buộc (khách vẫn xem được) — có token thì server biết "của tôi".
  Future<String?> _optionalToken() async {
    try {
      return await FirebaseAuth.instance.currentUser?.getIdToken();
    } catch (_) {
      return null;
    }
  }

  // ---------------- Danh mục bộ lọc ----------------

  Future<CategoryBundle> getCategories() async {
    final data = await _client.get('/social/categories');
    List<CategoryItem> parse(String key, String loai) => (data[key] as List<dynamic>? ?? [])
        .map((e) => CategoryItem.fromJson(loai, e as Map<String, dynamic>))
        .toList();
    return CategoryBundle(
      truong: parse('truong', 'truong'),
      monHoc: parse('mon_hoc', 'mon_hoc'),
      loaiTaiLieu: parse('loai_tai_lieu', 'loai_tai_lieu'),
    );
  }

  // ---------------- Tìm kiếm ----------------

  Future<SearchResult> searchDocuments({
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
      if (namHoc != null && namHoc.isNotEmpty) 'nam_hoc': namHoc,
      'sort': sort,
      'page': page.toString(),
      'limit': limit.toString(),
    };
    final queryString = Uri(queryParameters: params).query;

    final data = await _client.get('/social/documents/search?$queryString');
    final items = (data['items'] as List<dynamic>? ?? [])
        .map((e) => DocumentModel.fromJson(e as Map<String, dynamic>))
        .toList();
    return SearchResult(
      items: items,
      page: jsonInt(data['page']) ?? page,
      total: jsonInt(data['total']) ?? items.length,
      hasMore: jsonBool(data['has_more']),
    );
  }

  // ---------------- Bình luận ----------------

  /// Trả về cây bình luận (gốc + trả lời) và tổng số bình luận.
  Future<(List<CommentModel>, int)> getComments(int maTaiLieu) async {
    final token = await _optionalToken();
    final data = await _client.get('/social/documents/$maTaiLieu/comments', token: token);
    final flat = (data['items'] as List<dynamic>? ?? [])
        .map((e) => CommentModel.fromJson(e as Map<String, dynamic>))
        .toList();
    final total = jsonInt(data['total']) ?? flat.length;
    return (CommentModel.buildTree(flat), total);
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
    await _client.delete('/social/comments/$maBinhLuan', token: token);
  }

  // ---------------- Đánh giá sao ----------------

  Future<RatingSummary> getRatingSummary(int maTaiLieu) async {
    final token = await _optionalToken();
    final data = await _client.get('/social/documents/$maTaiLieu/ratings/summary', token: token);
    return RatingSummary.fromJson(data);
  }

  Future<void> postRating(int maTaiLieu, RatingModel rating) async {
    final token = await _requireToken();
    await _client.post(
      '/social/documents/$maTaiLieu/ratings',
      body: rating.toRequestJson(),
      token: token,
    );
  }

  // ---------------- Báo cáo vi phạm ----------------

  Future<ReportStatus> getReportStatus(int maTaiLieu) async {
    final token = await _optionalToken();
    final data = await _client.get('/social/documents/$maTaiLieu/report-status', token: token);
    return ReportStatus.fromJson(data);
  }

  Future<ReportResult> postReport(ReportModel report) async {
    final token = await _requireToken();
    final data = await _client.post(
      '/social/reports',
      body: report.toRequestJson(),
      token: token,
    );
    return ReportResult.fromJson(data);
  }
}