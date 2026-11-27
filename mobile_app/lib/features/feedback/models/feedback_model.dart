class FeedbackModel {
  final int maGopY;
  final int maNguoiDung;
  final String loaiVanDe;
  final String? tieuDe;
  final String moTa;
  final String? linkHinhAnh;
  final String trangThai; // pending, processing, resolved, closed
  final String? phanHoiAdmin;
  final String? tenNguoiPhanHoi;
  final DateTime ngayTao;
  final DateTime? ngayCapNhat;

  FeedbackModel({
    required this.maGopY,
    required this.maNguoiDung,
    required this.loaiVanDe,
    this.tieuDe,
    required this.moTa,
    this.linkHinhAnh,
    this.trangThai = 'pending',
    this.phanHoiAdmin,
    this.tenNguoiPhanHoi,
    required this.ngayTao,
    this.ngayCapNhat,
  });

  static int _toInt(dynamic value, [int fallback = 0]) {
    if (value is int) return value;
    if (value is num) return value.toInt();
    if (value != null) {
      return int.tryParse(value.toString()) ?? fallback;
    }
    return fallback;
  }

  factory FeedbackModel.fromJson(Map<String, dynamic> json) {
    return FeedbackModel(
      maGopY: _toInt(json['ma_gop_y']),
      maNguoiDung: _toInt(json['ma_nguoi_dung']),
      loaiVanDe: json['loai_van_de']?.toString() ?? 'other',
      tieuDe: json['tieu_de']?.toString(),
      moTa: json['mo_ta']?.toString() ?? '',
      linkHinhAnh: json['link_hinh_anh']?.toString(),
      trangThai: json['trang_thai']?.toString() ?? 'pending',
      phanHoiAdmin: json['phan_hoi_admin']?.toString(),
      tenNguoiPhanHoi: json['ten_nguoi_phan_hoi']?.toString(),
      ngayTao: json['ngay_tao'] != null
          ? DateTime.tryParse(json['ngay_tao'].toString()) ?? DateTime.now()
          : DateTime.now(),
      ngayCapNhat: json['ngay_cap_nhat'] != null
          ? DateTime.tryParse(json['ngay_cap_nhat'].toString())
          : null,
    );
  }
}