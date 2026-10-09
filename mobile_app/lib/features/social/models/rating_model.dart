import 'json_utils.dart';

class RatingModel {
  final int soSao;
  final String? nhanXet;

  RatingModel({required this.soSao, this.nhanXet})
      : assert(soSao >= 1 && soSao <= 5, 'so_sao phải từ 1 đến 5');

  Map<String, dynamic> toRequestJson() => {
        'so_sao': soSao,
        if (nhanXet != null && nhanXet!.trim().isNotEmpty) 'nhan_xet': nhanXet!.trim(),
      };
}

/// Tổng hợp đánh giá của 1 tài liệu (GET /social/documents/:id/ratings/summary)
class RatingSummary {
  final double diemTrungBinh;
  final int soLuot;
  final Map<int, int> phanBo; // số sao → số lượt
  final int? soSaoCuaToi;
  final String? nhanXetCuaToi;
  final bool laChuTaiLieu;

  RatingSummary({
    required this.diemTrungBinh,
    required this.soLuot,
    required this.phanBo,
    this.soSaoCuaToi,
    this.nhanXetCuaToi,
    this.laChuTaiLieu = false,
  });

  bool get daDanhGia => soSaoCuaToi != null;

  /// Tỉ lệ % của một mức sao
  double percentOf(int star) => soLuot == 0 ? 0 : (phanBo[star] ?? 0) / soLuot;

  factory RatingSummary.fromJson(Map<String, dynamic> json) {
    final raw = (json['phan_bo'] as Map?) ?? {};
    final phanBo = <int, int>{for (var i = 1; i <= 5; i++) i: jsonInt(raw['$i']) ?? 0};
    final mine = json['danh_gia_cua_toi'] as Map<String, dynamic>?;
    return RatingSummary(
      diemTrungBinh: jsonDouble(json['diem_danh_gia_tb']),
      soLuot: jsonInt(json['so_luot_danh_gia']) ?? 0,
      phanBo: phanBo,
      soSaoCuaToi: mine == null ? null : jsonInt(mine['so_sao']),
      nhanXetCuaToi: mine == null ? null : jsonString(mine['nhan_xet']),
      laChuTaiLieu: jsonBool(json['la_chu_tai_lieu']),
    );
  }
}
