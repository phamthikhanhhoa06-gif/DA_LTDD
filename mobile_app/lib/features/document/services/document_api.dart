import 'dart:convert';
import 'dart:io';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;

import '../../../core/app_config.dart';

class DocumentApi {
  final FirebaseAuth _firebaseAuth =
      FirebaseAuth.instance;

  // ============================================================
  // FIREBASE TOKEN
  // ============================================================

  Future<String> _getToken() async {
    final user =
        _firebaseAuth.currentUser;

    if (user == null) {
      throw Exception(
        'Bạn chưa đăng nhập',
      );
    }

    final token =
        await user.getIdToken();

    if (token == null ||
        token.isEmpty) {
      throw Exception(
        'Không lấy được Firebase ID Token',
      );
    }

    return token;
  }

  // ============================================================
  // UPLOAD
  // ============================================================

  Future<Map<String, dynamic>>
      uploadDocument({
    required File file,

    required String tieuDe,

    String? moTa,

    int? maMonHoc,

    int? maLoaiTaiLieu,

    String? namHoc,

    String? tenGiangVien,

    bool dangAnDanh = false,
  }) async {
    final token =
        await _getToken();

    final uri = Uri.parse(
      '${AppConfig.apiBaseUrl}'
      '/documents/upload',
    );

    final request =
        http.MultipartRequest(
      'POST',
      uri,
    );

    request.headers[
        'Authorization'] =
        'Bearer $token';

    request.fields[
        'tieu_de'] =
        tieuDe.trim();

    if (moTa != null &&
        moTa.trim().isNotEmpty) {
      request.fields[
          'mo_ta'] = moTa.trim();
    }

    if (maMonHoc != null) {
      request.fields[
          'ma_mon_hoc'] =
          maMonHoc.toString();
    }

    if (maLoaiTaiLieu != null) {
      request.fields[
          'ma_loai_tai_lieu'] =
          maLoaiTaiLieu.toString();
    }

    if (namHoc != null &&
        namHoc.trim().isNotEmpty) {
      request.fields[
          'nam_hoc'] =
          namHoc.trim();
    }

    if (tenGiangVien != null &&
        tenGiangVien
            .trim()
            .isNotEmpty) {
      request.fields[
          'ten_giang_vien'] =
          tenGiangVien.trim();
    }

    request.fields[
        'dang_an_danh'] =
        dangAnDanh.toString();

    request.files.add(
      await http.MultipartFile.fromPath(
        'file',
        file.path,
        filename: file.path
            .split(
              Platform.pathSeparator,
            )
            .last,
      ),
    );

    final streamedResponse =
        await request.send();

    final response =
        await http.Response
            .fromStream(
      streamedResponse,
    );

    final responseData =
        _decodeResponse(response);

    if (response.statusCode >=
            200 &&
        response.statusCode < 300) {
      return responseData;
    }

    throw Exception(
      responseData['message']
              ?.toString() ??
          'Upload thất bại '
              '(${response.statusCode})',
    );
  }

  // ============================================================
  // CHI TIẾT
  // ============================================================

  Future<Map<String, dynamic>>
      getDocumentDetail(
    int documentId,
  ) async {
    final token =
        await _getToken();

    final uri = Uri.parse(
      '${AppConfig.apiBaseUrl}'
      '/documents/$documentId',
    );

    final response =
        await http.get(
      uri,
      headers: {
        'Authorization':
            'Bearer $token',
      },
    );

    final responseData =
        _decodeResponse(response);

    if (response.statusCode >=
            200 &&
        response.statusCode < 300) {
      final document =
          responseData['document'];

      if (document
          is Map<String, dynamic>) {
        return document;
      }

      return responseData;
    }

    throw Exception(
      responseData['message']
              ?.toString() ??
          'Không thể lấy thông tin '
              'tài liệu '
              '(${response.statusCode})',
    );
  }

  // ============================================================
  // TÀI LIỆU CỦA TÔI
  // ============================================================

  Future<List<Map<String, dynamic>>>
      getMyDocuments() async {
    final token =
        await _getToken();

    final uri = Uri.parse(
      '${AppConfig.apiBaseUrl}'
      '/documents/mine',
    );

    final response =
        await http.get(
      uri,
      headers: {
        'Authorization':
            'Bearer $token',
      },
    );

    final responseData =
        _decodeResponse(response);

    if (response.statusCode >=
            200 &&
        response.statusCode < 300) {
      final items =
          responseData['items'];

      if (items is List) {
        return items
            .whereType<Map>()
            .map(
              (item) =>
                  Map<String, dynamic>
                      .from(item),
            )
            .toList();
      }

      return [];
    }

    throw Exception(
      responseData['message']
              ?.toString() ??
          'Không thể lấy danh sách '
              'tài liệu',
    );
  }

  // ============================================================
  // PREVIEW
  // ============================================================

  Future<List<int>>
      getPreviewBytes(
    int documentId,
  ) async {
    final token =
        await _getToken();

    final uri = Uri.parse(
      '${AppConfig.apiBaseUrl}'
      '/documents/$documentId/preview',
    );

    final response =
        await http.get(
      uri,
      headers: {
        'Authorization':
            'Bearer $token',
      },
    );

    if (response.statusCode >=
            200 &&
        response.statusCode < 300) {
      return response.bodyBytes;
    }

    final responseData =
        _decodeResponse(response);

    throw Exception(
      responseData['message']
              ?.toString() ??
          'Không thể xem trước tài liệu '
              '(${response.statusCode})',
    );
  }

  // ============================================================
  // LẤY URL TẢI TÀI LIỆU TỪ BACKEND
  // ============================================================

  Future<String>
      getDownloadUrl(
    int documentId,
  ) async {
    final token =
        await _getToken();

    final uri = Uri.parse(
      '${AppConfig.apiBaseUrl}'
      '/documents/$documentId/download',
    );

    final response =
        await http.get(
      uri,
      headers: {
        'Authorization':
            'Bearer $token',
      },
    );

    final responseData =
        _decodeResponse(response);

    if (response.statusCode >=
            200 &&
        response.statusCode < 300) {
      final signedUrl =
          responseData[
              'download_url']
              ?.toString();

      if (signedUrl == null ||
          signedUrl.isEmpty) {
        throw Exception(
          'Backend không trả về '
          'đường dẫn tải tài liệu',
        );
      }

      return signedUrl;
    }

    throw Exception(
      responseData['message']
              ?.toString() ??
          'Không thể tạo link tải tài liệu '
              '(${response.statusCode})',
    );
  }

  // ============================================================
  // TẢI NỘI DUNG FILE TỪ URL DO BACKEND CUNG CẤP
  // ============================================================

  Future<List<int>>
      downloadFileFromSignedUrl(
    String signedUrl,
  ) async {
    final response =
        await http.get(
      Uri.parse(signedUrl),
    );

    if (response.statusCode >=
            200 &&
        response.statusCode < 300) {
      return response.bodyBytes;
    }

    throw Exception(
      'Link tải đã hết hạn hoặc '
      'file không thể tải '
      '(${response.statusCode})',
    );
  }

  // ============================================================
  // GHI NHẬN TẢI THÀNH CÔNG
  // ============================================================

  Future<Map<String, dynamic>>
      completeDownload(
    int documentId,
  ) async {
    final token =
        await _getToken();

    final uri = Uri.parse(
      '${AppConfig.apiBaseUrl}'
      '/documents/$documentId/'
      'download-complete',
    );

    final response =
        await http.post(
      uri,
      headers: {
        'Authorization':
            'Bearer $token',
      },
    );

    final responseData =
        _decodeResponse(response);

    if (response.statusCode >=
            200 &&
        response.statusCode < 300) {
      return responseData;
    }

    throw Exception(
      responseData['message']
              ?.toString() ??
          'Không thể ghi nhận '
          'lượt tải '
          '(${response.statusCode})',
    );
  }

  // ============================================================
  // DECODE JSON
  // ============================================================

  Map<String, dynamic>
      _decodeResponse(
    http.Response response,
  ) {
    if (response.body.isEmpty) {
      return {};
    }

    try {
      final decoded =
          jsonDecode(response.body);

      if (decoded
          is Map<String, dynamic>) {
        return decoded;
      }

      return {};
    } catch (_) {
      return {};
    }
  }
}