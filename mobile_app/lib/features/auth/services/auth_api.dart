import 'dart:io';

import '../../../core/api_client.dart';
import '../models/school.dart';

class AuthApi {
  final ApiClient _client = ApiClient();

  Future<List<School>> fetchSchools() async {
    final data = await _client.get('/auth/schools');

    final items = data['items'] as List<dynamic>? ?? [];

    return items
        .map(
          (item) => School.fromJson(
            item as Map<String, dynamic>,
          ),
        )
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

  Future<Map<String, dynamic>> syncEmailVerification(
    String token,
  ) {
    return _client.post(
      '/auth/sync-email-verification',
      token: token,
    );
  }

  Future<Map<String, dynamic>> me(String token) {
    return _client.get(
      '/auth/me',
      token: token,
    );
  }

  Future<Map<String, dynamic>> getProfile(
    String token,
  ) {
    return _client.get(
      '/profile/me',
      token: token,
    );
  }

  Future<Map<String, dynamic>> updateProfile({
    required String token,
    String? hoTen,
    int? maKhoa,
    String? namHoc,
    bool? macDinhAnDanh,
  }) {
    return _client.put(
      '/profile/me',
      token: token,
      body: {
        if (hoTen != null) 'ho_ten': hoTen,
        if (maKhoa != null) 'ma_khoa': maKhoa,
        if (namHoc != null) 'nam_hoc': namHoc,
        if (macDinhAnDanh != null) 'mac_dinh_an_danh': macDinhAnDanh,
      },
    );
  }

  Future<Map<String, dynamic>> uploadAvatar({
    required String token,
    required File file,
  }) {
    return _client.uploadAvatar(
      '/profile/avatar',
      file,
      token: token,
    );
  }

  Future<Map<String, dynamic>> changePassword({
    required String token,
    required String newPassword,
  }) {
    return _client.patch(
      '/profile/password',
      token: token,
      body: {
        'new_password': newPassword,
      },
    );
  }
}
