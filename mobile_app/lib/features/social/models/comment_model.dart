import 'json_utils.dart';

class CommentModel {
  final int maBinhLuan;
  final int maTaiLieu;
  final int maNguoiDung;
  final int? maBinhLuanGoc;
  final String noiDung;
  final bool daXoa;
  final DateTime ngayTao;
  final String? hoTen;
  final String? linkAnhDaiDien;
  final String? vaiTro;
  final String? namHoc;
  final bool laTacGia;
  final bool laCuaToi;

  /// Các câu trả lời (client tự gom theo ma_binh_luan_goc)
  final List<CommentModel> replies = [];

  CommentModel({
    required this.maBinhLuan,
    required this.maTaiLieu,
    required this.maNguoiDung,
    this.maBinhLuanGoc,
    required this.noiDung,
    this.daXoa = false,
    required this.ngayTao,
    this.hoTen,
    this.linkAnhDaiDien,
    this.vaiTro,
    this.namHoc,
    this.laTacGia = false,
    this.laCuaToi = false,
  });

  /// Dùng khi gửi bình luận mới (chỉ cần nội dung + bình luận gốc).
  factory CommentModel.draft({required int maTaiLieu, required String noiDung, int? maBinhLuanGoc}) {
    return CommentModel(
      maBinhLuan: 0,
      maTaiLieu: maTaiLieu,
      maNguoiDung: 0,
      maBinhLuanGoc: maBinhLuanGoc,
      noiDung: noiDung,
      ngayTao: DateTime.now(),
    );
  }

  String get displayName => (hoTen == null || hoTen!.trim().isEmpty) ? 'Sinh viên' : hoTen!;

  String get initials {
    final parts = displayName.trim().split(RegExp(r'\s+'));
    if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
    return (parts[parts.length - 2].substring(0, 1) + parts.last.substring(0, 1)).toUpperCase();
  }

  factory CommentModel.fromJson(Map<String, dynamic> json) {
    return CommentModel(
      maBinhLuan: jsonInt(json['ma_binh_luan']) ?? 0,
      maTaiLieu: jsonInt(json['ma_tai_lieu']) ?? 0,
      maNguoiDung: jsonInt(json['ma_nguoi_dung']) ?? 0,
      maBinhLuanGoc: jsonInt(json['ma_binh_luan_goc']),
      noiDung: json['noi_dung']?.toString() ?? '',
      daXoa: jsonBool(json['da_xoa']),
      ngayTao: jsonDate(json['ngay_tao']),
      hoTen: jsonString(json['ho_ten']),
      linkAnhDaiDien: jsonString(json['link_anh_dai_dien']),
      vaiTro: jsonString(json['vai_tro']),
      namHoc: jsonString(json['nam_hoc']),
      laTacGia: jsonBool(json['la_tac_gia']),
      laCuaToi: jsonBool(json['la_cua_toi']),
    );
  }

  Map<String, dynamic> toRequestJson() => {
        'noi_dung': noiDung,
        if (maBinhLuanGoc != null) 'ma_binh_luan_goc': maBinhLuanGoc,
      };

  /// Gom danh sách phẳng thành cây 2 cấp (bình luận gốc + trả lời).
  static List<CommentModel> buildTree(List<CommentModel> flat) {
    final roots = <CommentModel>[];
    final byId = {for (final c in flat) c.maBinhLuan: c};
    for (final c in flat) {
      final parent = c.maBinhLuanGoc == null ? null : byId[c.maBinhLuanGoc];
      if (parent == null) {
        roots.add(c);
      } else {
        parent.replies.add(c);
      }
    }
    // Bình luận mới nhất lên đầu, trả lời giữ thứ tự thời gian
    roots.sort((a, b) => b.ngayTao.compareTo(a.ngayTao));
    return roots;
  }
}
