/// Model đại diện cho bảng BAO_CAO_VI_PHAM.
/// loaiDoiTuong: 'tai_lieu' hoặc 'binh_luan'
class ReportModel {
  final String loaiDoiTuong;
  final int? maTaiLieu;
  final int? maBinhLuan;
  final String lyDoChinh;
  final String? moTaChiTiet;

  ReportModel({
    required this.loaiDoiTuong,
    this.maTaiLieu,
    this.maBinhLuan,
    required this.lyDoChinh,
    this.moTaChiTiet,
  }) : assert(
          (loaiDoiTuong == 'tai_lieu' && maTaiLieu != null) ||
              (loaiDoiTuong == 'binh_luan' && maBinhLuan != null),
          'Phải có ma_tai_lieu hoặc ma_binh_luan tương ứng với loai_doi_tuong',
        );

  Map<String, dynamic> toRequestJson() => {
        'loai_doi_tuong': loaiDoiTuong,
        if (maTaiLieu != null) 'ma_tai_lieu': maTaiLieu,
        if (maBinhLuan != null) 'ma_binh_luan': maBinhLuan,
        'ly_do_chinh': lyDoChinh,
        if (moTaChiTiet != null) 'mo_ta_chi_tiet': moTaChiTiet,
      };
}
