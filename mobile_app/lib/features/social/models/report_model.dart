import 'json_utils.dart';

class ReportModel {
  final String loaiDoiTuong; // 'tai_lieu' | 'binh_luan'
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

/// Lý do báo cáo mặc định (khớp với backend REPORT_REASONS)
class ReportReason {
  final String title;
  final String description;
  const ReportReason(this.title, this.description);

  static const all = [
    ReportReason('Tài liệu sai lệch môn học / nội dung spam',
        'Tài liệu rỗng, quảng cáo, không đúng giáo trình trường'),
    ReportReason('Vi phạm bản quyền giảng viên / nhà trường',
        'Đề thi mật, tài liệu thương mại có bản quyền sở hữu trí tuệ'),
    ReportReason('Nội dung phản cảm hoặc từ ngữ cấm',
        'Chứa thông tin độc hại, xuyên tạc văn hoá sư phạm'),
    ReportReason('Khác', 'Chi tiết thêm tại phần mô tả bên dưới'),
  ];
}

/// Trạng thái báo cáo của 1 tài liệu (GET /social/documents/:id/report-status)
class ReportStatus {
  final int soBaoCao;
  final int nguongAn;
  final bool daAn;
  final bool daBaoCaoBoiToi;
  final String tieuDe;

  ReportStatus({
    required this.soBaoCao,
    required this.nguongAn,
    required this.daAn,
    required this.daBaoCaoBoiToi,
    required this.tieuDe,
  });

  factory ReportStatus.fromJson(Map<String, dynamic> json) => ReportStatus(
        soBaoCao: jsonInt(json['so_bao_cao']) ?? 0,
        nguongAn: jsonInt(json['nguong_an']) ?? 3,
        daAn: jsonBool(json['da_an']),
        daBaoCaoBoiToi: jsonBool(json['da_bao_cao_boi_toi']),
        tieuDe: json['tieu_de']?.toString() ?? '',
      );
}

/// Kết quả sau khi gửi báo cáo
class ReportResult {
  final String message;
  final int? soBaoCao;
  final int nguongAn;
  final bool tuDongAn;

  ReportResult({required this.message, this.soBaoCao, this.nguongAn = 3, this.tuDongAn = false});

  factory ReportResult.fromJson(Map<String, dynamic> json) => ReportResult(
        message: json['message']?.toString() ?? 'Đã gửi báo cáo',
        soBaoCao: jsonInt(json['so_bao_cao']),
        nguongAn: jsonInt(json['nguong_an']) ?? 3,
        tuDongAn: jsonBool(json['tu_dong_an']),
      );
}
