/// Model đại diện cho bảng BINH_LUAN.
class CommentModel {
  final int maBinhLuan;
  final int maTaiLieu;
  final int maNguoiDung;
  final int? maBinhLuanGoc;
  final String noiDung;
  final bool daXoa;
  final DateTime ngayTao;

  CommentModel({
    required this.maBinhLuan,
    required this.maTaiLieu,
    required this.maNguoiDung,
    this.maBinhLuanGoc,
    required this.noiDung,
    this.daXoa = false,
    required this.ngayTao,
  });

  factory CommentModel.fromJson(Map<String, dynamic> json) {
    return CommentModel(
      maBinhLuan: json['ma_binh_luan'] as int,
      maTaiLieu: json['ma_tai_lieu'] as int,
      maNguoiDung: json['ma_nguoi_dung'] as int,
      maBinhLuanGoc: json['ma_binh_luan_goc'] as int?,
      noiDung: json['noi_dung'] as String? ?? '',
      daXoa: json['da_xoa'] as bool? ?? false,
      ngayTao: DateTime.tryParse(json['ngay_tao']?.toString() ?? '') ?? DateTime.now(),
    );
  }

  Map<String, dynamic> toRequestJson() => {
        'noi_dung': noiDung,
        if (maBinhLuanGoc != null) 'ma_binh_luan_goc': maBinhLuanGoc,
      };
}
