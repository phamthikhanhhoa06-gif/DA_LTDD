import '../../../core/api_client.dart';
import '../models/school.dart';

class AuthApi {
  final ApiClient _client = ApiClient();

  Future<List<School>> fetchSchools() async {
    final data = await _client.get('/auth/schools');

    final items = data['items'] as List<dynamic>? ?? [];

    return items
        .map((e) => School.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> register({
    required String email,
    required String password,
    required int maTruong,
    String? hoTen,
  }) async {
    await _client.post(
      '/auth/register',
      body: {
        'email': email,
        'password': password,
        'ma_truong': maTruong,
        'ho_ten': hoTen,
      },
    );
  }

  Future<Map<String, dynamic>> syncEmailVerification(String token) async {
    return _client.post(
      '/auth/sync-email-verification',
      token: token,
    );
  }

  Future<Map<String, dynamic>> me(String token) async {
    return _client.get(
      '/auth/me',
      token: token,
    );
  }
}