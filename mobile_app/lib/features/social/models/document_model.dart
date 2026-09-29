/// Model đại diện cho 1 tài liệu trong kết quả tìm kiếm.
/// Khớp với response của API: GET /api/documents/search
class DocumentModel {
  final int maTaiLieu;
  final String tieuDe;
  final String? moTa;
  final String? namHoc;
  final String? dinhDangFile;
  final int luotXem;
  final int luotTai;
  final double diemDanhGiaTb;
  final int soLuotDanhGia;
  final DateTime ngayTao;
  final int maMonHoc;
  final int maLoaiTaiLieu;

  DocumentModel({
    required this.maTaiLieu,
    required this.tieuDe,
    this.moTa,
    this.namHoc,
    this.dinhDangFile,
    this.luotXem = 0,
    this.luotTai = 0,
    this.diemDanhGiaTb = 0,
    this.soLuotDanhGia = 0,
    required this.ngayTao,
    required this.maMonHoc,
    required this.maLoaiTaiLieu,
  });

  factory DocumentModel.fromJson(Map<String, dynamic> json) {
    return DocumentModel(
      maTaiLieu: json['ma_tai_lieu'] as int,
      tieuDe: json['tieu_de'] as String? ?? '',
      moTa: json['mo_ta'] as String?,
      namHoc: json['nam_hoc'] as String?,
      dinhDangFile: json['dinh_dang_file'] as String?,
      luotXem: json['luot_xem'] as int? ?? 0,
      luotTai: json['luot_tai'] as int? ?? 0,
      diemDanhGiaTb: (json['diem_danh_gia_tb'] as num?)?.toDouble() ?? 0,
      soLuotDanhGia: json['so_luot_danh_gia'] as int? ?? 0,
      ngayTao: DateTime.tryParse(json['ngay_tao']?.toString() ?? '') ?? DateTime.now(),
      maMonHoc: json['ma_mon_hoc'] as int? ?? 0,
      maLoaiTaiLieu: json['ma_loai_tai_lieu'] as int? ?? 0,
    );
  }
}
