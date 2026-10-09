import 'json_utils.dart';

class DocumentModel {
  final int maTaiLieu;
  final String tieuDe;
  final String? moTa;
  final String? namHoc;
  final String? tenGiangVien;
  final String? dinhDangFile;
  final int? dungLuong;
  final int luotXem;
  final int luotTai;
  final double diemDanhGiaTb;
  final int soLuotDanhGia;
  final DateTime ngayTao;
  final int? maMonHoc;
  final int? maLoaiTaiLieu;
  final String? tenMonHoc;
  final String? maCodeMon;
  final String? tenLoai;
  final String? tenTruong;
  final String? tenNguoiDang;
  final bool dangAnDanh;
  final String trangThai;

  DocumentModel({
    required this.maTaiLieu,
    required this.tieuDe,
    this.moTa,
    this.namHoc,
    this.tenGiangVien,
    this.dinhDangFile,
    this.dungLuong,
    this.luotXem = 0,
    this.luotTai = 0,
    this.diemDanhGiaTb = 0,
    this.soLuotDanhGia = 0,
    required this.ngayTao,
    this.maMonHoc,
    this.maLoaiTaiLieu,
    this.tenMonHoc,
    this.maCodeMon,
    this.tenLoai,
    this.tenTruong,
    this.tenNguoiDang,
    this.dangAnDanh = false,
    this.trangThai = 'approved',
  });

  /// Đuôi file in hoa (PDF, DOCX...) để hiển thị icon.
  String get fileLabel {
    final f = (dinhDangFile ?? '').replaceAll('.', '').toUpperCase();
    return f.isEmpty ? 'FILE' : f;
  }

  factory DocumentModel.fromJson(Map<String, dynamic> json) {
    return DocumentModel(
      maTaiLieu: jsonInt(json['ma_tai_lieu']) ?? 0,
      tieuDe: json['tieu_de']?.toString() ?? '',
      moTa: jsonString(json['mo_ta']),
      namHoc: jsonString(json['nam_hoc']),
      tenGiangVien: jsonString(json['ten_giang_vien']),
      dinhDangFile: jsonString(json['dinh_dang_file']),
      dungLuong: jsonInt(json['dung_luong']),
      luotXem: jsonInt(json['luot_xem']) ?? 0,
      luotTai: jsonInt(json['luot_tai']) ?? 0,
      diemDanhGiaTb: jsonDouble(json['diem_danh_gia_tb']),
      soLuotDanhGia: jsonInt(json['so_luot_danh_gia']) ?? 0,
      ngayTao: jsonDate(json['ngay_tao']),
      maMonHoc: jsonInt(json['ma_mon_hoc']),
      maLoaiTaiLieu: jsonInt(json['ma_loai_tai_lieu']),
      tenMonHoc: jsonString(json['ten_mon_hoc']),
      maCodeMon: jsonString(json['ma_code_mon']),
      tenLoai: jsonString(json['ten_loai']),
      tenTruong: jsonString(json['ten_truong']),
      tenNguoiDang: jsonString(json['ten_nguoi_dang']),
      dangAnDanh: jsonBool(json['dang_an_danh']),
      trangThai: json['trang_thai']?.toString() ?? 'approved',
    );
  }

  /// Dùng để lưu vào SQLite (Tài liệu đã lưu).
  Map<String, dynamic> toLocalJson() => {
        'ma_tai_lieu': maTaiLieu,
        'tieu_de': tieuDe,
        'mo_ta': moTa,
        'nam_hoc': namHoc,
        'dinh_dang_file': dinhDangFile,
        'luot_tai': luotTai,
        'diem_danh_gia_tb': diemDanhGiaTb,
        'so_luot_danh_gia': soLuotDanhGia,
        'ten_mon_hoc': tenMonHoc,
        'ten_loai': tenLoai,
        'ten_truong': tenTruong,
        'ten_nguoi_dang': tenNguoiDang,
        'ngay_tao': ngayTao.toIso8601String(),
      };
}

/// Kết quả tìm kiếm có phân trang.
class SearchResult {
  final List<DocumentModel> items;
  final int page;
  final int total;
  final bool hasMore;

  SearchResult({required this.items, required this.page, required this.total, required this.hasMore});
}
