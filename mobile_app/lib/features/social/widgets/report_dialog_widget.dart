import 'package:flutter/material.dart';

import '../../../core/api_client.dart';
import '../models/report_model.dart';
import '../services/social_api.dart';
import '../social_theme.dart';

/// Báo cáo vi phạm dạng bottom sheet — dùng cho BÌNH LUẬN
/// (tài liệu dùng màn hình đầy đủ ReportDocumentScreen theo sr8).
Future<void> showReportCommentSheet({required BuildContext context, required int maBinhLuan}) {
  return showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
    builder: (_) => Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: _ReportForm(loaiDoiTuong: 'binh_luan', maBinhLuan: maBinhLuan, compact: true),
    ),
  );
}

/// Giữ lại API cũ để code khác (nếu có) vẫn gọi được.
Future<void> showReportDialog({
  required BuildContext context,
  required String loaiDoiTuong,
  int? maTaiLieu,
  int? maBinhLuan,
}) {
  return showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
    builder: (_) => Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: _ReportForm(loaiDoiTuong: loaiDoiTuong, maTaiLieu: maTaiLieu, maBinhLuan: maBinhLuan, compact: true),
    ),
  );
}

/// Form "Ghi nhận vi phạm" dùng chung cho sheet và màn hình sr8.
class ReportFormWidget extends StatelessWidget {
  final String loaiDoiTuong;
  final int? maTaiLieu;
  final int? maBinhLuan;
  final ValueChanged<ReportResult>? onSubmitted;
  final bool disabled;
  final String? disabledReason;

  const ReportFormWidget({
    super.key,
    required this.loaiDoiTuong,
    this.maTaiLieu,
    this.maBinhLuan,
    this.onSubmitted,
    this.disabled = false,
    this.disabledReason,
  });

  @override
  Widget build(BuildContext context) => _ReportForm(
        loaiDoiTuong: loaiDoiTuong,
        maTaiLieu: maTaiLieu,
        maBinhLuan: maBinhLuan,
        onSubmitted: onSubmitted,
        disabled: disabled,
        disabledReason: disabledReason,
      );
}

class _ReportForm extends StatefulWidget {
  final String loaiDoiTuong;
  final int? maTaiLieu;
  final int? maBinhLuan;
  final bool compact;
  final ValueChanged<ReportResult>? onSubmitted;
  final bool disabled;
  final String? disabledReason;

  const _ReportForm({
    required this.loaiDoiTuong,
    this.maTaiLieu,
    this.maBinhLuan,
    this.compact = false,
    this.onSubmitted,
    this.disabled = false,
    this.disabledReason,
  });

  @override
  State<_ReportForm> createState() => _ReportFormState();
}

class _ReportFormState extends State<_ReportForm> {
  final _api = SocialApi();
  final _moTa = TextEditingController();
  int _reason = 0;
  bool _submitting = false;

  @override
  void dispose() {
    _moTa.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final reason = ReportReason.all[_reason];
    final moTa = _moTa.text.trim();
    if (reason.title == 'Khác' && moTa.isEmpty) {
      _snack('Vui lòng mô tả chi tiết khi chọn "Khác"');
      return;
    }
    setState(() => _submitting = true);
    try {
      final result = await _api.postReport(ReportModel(
        loaiDoiTuong: widget.loaiDoiTuong,
        maTaiLieu: widget.maTaiLieu,
        maBinhLuan: widget.maBinhLuan,
        lyDoChinh: reason.title,
        moTaChiTiet: moTa.isEmpty ? null : moTa,
      ));
      if (!mounted) return;
      _snack(result.message);
      if (widget.compact) Navigator.pop(context);
      widget.onSubmitted?.call(result);
    } on ApiException catch (e) {
      _snack(e.message);
    } catch (e) {
      _snack('Lỗi: $e');
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  @override
  Widget build(BuildContext context) {
    final form = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (widget.compact) ...[
          Center(
            child: Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(color: SocialColors.border, borderRadius: BorderRadius.circular(2)),
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              const Icon(Icons.flag_outlined, color: SocialColors.danger),
              const SizedBox(width: 8),
              Text(
                widget.loaiDoiTuong == 'binh_luan' ? 'Báo cáo bình luận vi phạm' : 'Báo cáo tài liệu vi phạm',
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
              ),
            ],
          ),
          const SizedBox(height: 12),
        ],
        RichText(
          text: const TextSpan(
            style: TextStyle(fontSize: 18, color: SocialColors.textPrimary, fontWeight: FontWeight.w500),
            children: [
              TextSpan(text: 'Lý do vi phạm '),
              TextSpan(text: '*', style: TextStyle(color: SocialColors.danger)),
            ],
          ),
        ),
        const SizedBox(height: 8),
        ...List.generate(ReportReason.all.length, (i) {
          final r = ReportReason.all[i];
          final selected = _reason == i;
          return Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Material(
              color: selected ? SocialColors.primarySoft : SocialColors.background,
              borderRadius: BorderRadius.circular(12),
              child: InkWell(
                borderRadius: BorderRadius.circular(12),
                onTap: widget.disabled ? null : () => setState(() => _reason = i),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(
                        selected ? Icons.radio_button_checked : Icons.radio_button_off,
                        color: selected ? SocialColors.primary : SocialColors.textSecondary,
                        size: 22,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(r.title, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w500)),
                            const SizedBox(height: 2),
                            Text(r.description,
                                style: const TextStyle(fontSize: 12.5, color: SocialColors.textSecondary)),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
        }),
        const SizedBox(height: 8),
        const Text.rich(
          TextSpan(
            style: TextStyle(fontSize: 18, color: SocialColors.textPrimary, fontWeight: FontWeight.w500),
            children: [
              TextSpan(text: 'Chi tiết vi phạm '),
              TextSpan(
                text: '(Tùy chọn minh chứng)',
                style: TextStyle(fontSize: 12.5, color: SocialColors.textSecondary),
              ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        TextField(
          controller: _moTa,
          enabled: !widget.disabled,
          maxLines: 3,
          maxLength: 2000,
          decoration: SocialStyles.input(
            'Ghi rõ số trang vi phạm, nội dung cụ thể hoặc liên kết đối chiếu để hỗ trợ ban kiểm duyệt...',
          ),
        ),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(color: SocialColors.primarySoft, borderRadius: BorderRadius.circular(12)),
          child: const Row(
            children: [
              Icon(Icons.lock_outline, size: 18, color: SocialColors.primaryDark),
              SizedBox(width: 8),
              Expanded(
                child: Text.rich(
                  TextSpan(
                    style: TextStyle(fontSize: 12.5, color: SocialColors.textPrimary),
                    children: [
                      TextSpan(text: 'Ràng buộc danh tính: Mỗi tài khoản chỉ được gửi báo cáo '),
                      TextSpan(text: 'duy nhất 1 lần', style: TextStyle(fontWeight: FontWeight.w700)),
                      TextSpan(text: ' trên từng nội dung để chống spam đánh gậy vô căn cứ.'),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        SizedBox(
          width: double.infinity,
          height: 52,
          child: FilledButton.icon(
            onPressed: (_submitting || widget.disabled) ? null : _submit,
            style: FilledButton.styleFrom(
              backgroundColor: SocialColors.primaryDark,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            ),
            icon: _submitting
                ? const SizedBox(
                    width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                : const Icon(Icons.send_rounded),
            label: Text(
              widget.disabled ? (widget.disabledReason ?? 'Không thể báo cáo') : 'Gửi báo cáo vi phạm',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
            ),
          ),
        ),
      ],
    );

    if (!widget.compact) return form;
    return SafeArea(
      child: SingleChildScrollView(padding: const EdgeInsets.fromLTRB(20, 10, 20, 16), child: form),
    );
  }
}
