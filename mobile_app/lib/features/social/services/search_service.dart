import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:firebase_auth/firebase_auth.dart';
import '../models/document_model.dart';

/// TODO: đổi baseUrl theo địa chỉ backend thật của nhóm (localhost khi dev,
/// domain thật khi deploy). Nên đưa baseUrl này vào 1 file config dùng chung
/// cho cả app (ví dụ core/config/api_config.dart) thay vì khai báo lại ở mỗi service.
const String kApiBaseUrl = 'http://10.0.2.2:3000/api'; // 10.0.2.2 = localhost khi chạy Android emulator

class SearchService {
  /// Tìm kiếm tài liệu theo từ khóa + bộ lọc.
  /// Không cần token vì API search là public (chỉ trả tài liệu approved).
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
      if (maTruong != null) 'truong': maTruong.toString(),
      if (maMonHoc != null) 'mon_hoc': maMonHoc.toString(),
      if (maLoai != null) 'loai': maLoai.toString(),
      if (namHoc != null) 'nam_hoc': namHoc,
      'sort': sort,
      'page': page.toString(),
      'limit': limit.toString(),
    };

    final uri = Uri.parse('$kApiBaseUrl/documents/search').replace(queryParameters: params);
    final response = await http.get(uri);

    if (response.statusCode != 200) {
      throw Exception('Lỗi tìm kiếm tài liệu: ${response.statusCode}');
    }

    final body = jsonDecode(response.body) as Map<String, dynamic>;
    final data = (body['data'] as List<dynamic>? ?? []);
    return data.map((e) => DocumentModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Helper lấy Firebase ID Token hiện tại (dùng chung cho các service cần xác thực).
  static Future<String?> getIdToken() async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) return null;
    return user.getIdToken();
  }
}
