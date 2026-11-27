class NotificationModel {
  final int maThongBao;
  final int maNguoiDung;
  final String loaiThongBao;
  final String tieuDe;
  final String noiDung;
  final String? loaiThamChieu;
  final int? maThamChieu;
  bool daDoc;
  final DateTime ngayTao;
  final DateTime? ngayDoc;

  NotificationModel({
    required this.maThongBao,
    required this.maNguoiDung,
    required this.loaiThongBao,
    required this.tieuDe,
    required this.noiDung,
    this.loaiThamChieu,
    this.maThamChieu,
    this.daDoc = false,
    required this.ngayTao,
    this.ngayDoc,
  });

  static int _toInt(dynamic value, [int fallback = 0]) {
    if (value is int) return value;
    if (value is num) return value.toInt();
    if (value != null) {
      return int.tryParse(value.toString()) ?? fallback;
    }
    return fallback;
  }

  factory NotificationModel.fromJson(Map<String, dynamic> json) {
    return NotificationModel(
      maThongBao: _toInt(json['ma_thong_bao']),
      maNguoiDung: _toInt(json['ma_nguoi_dung']),
      loaiThongBao: json['loai_thong_bao']?.toString() ?? 'system',
      tieuDe: json['tieu_de']?.toString() ?? '',
      noiDung: json['noi_dung']?.toString() ?? '',
      loaiThamChieu: json['loai_tham_chieu']?.toString(),
      maThamChieu: json['ma_tham_chieu'] != null
          ? int.tryParse(json['ma_tham_chieu'].toString())
          : null,
      daDoc: json['da_doc'] == true || json['da_doc'] == 1,
      ngayTao: json['ngay_tao'] != null
          ? DateTime.tryParse(json['ngay_tao'].toString()) ?? DateTime.now()
          : DateTime.now(),
      ngayDoc: json['ngay_doc'] != null
          ? DateTime.tryParse(json['ngay_doc'].toString())
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'ma_thong_bao': maThongBao,
      'ma_nguoi_dung': maNguoiDung,
      'loai_thong_bao': loaiThongBao,
      'tieu_de': tieuDe,
      'noi_dung': noiDung,
      'loai_tham_chieu': loaiThamChieu,
      'ma_tham_chieu': maThamChieu,
      'da_doc': daDoc,
      'ngay_tao': ngayTao.toIso8601String(),
      'ngay_doc': ngayDoc?.toIso8601String(),
    };
  }
}