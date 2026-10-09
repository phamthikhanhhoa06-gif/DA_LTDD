import 'package:flutter/material.dart';

import '../models/document_model.dart';
import '../models/report_model.dart';
import '../services/social_api.dart';
import '../social_navigation.dart';
import '../social_theme.dart';
import '../widgets/report_dialog_widget.dart';

/// Màn "Báo cáo vi phạm & Tự động ẩn" (thiết kế Stitch sr8).
class ReportDocumentScreen extends StatefulWidget {
  final int maTaiLieu;
  final DocumentModel? document;

  const ReportDocumentScreen({super.key, required this.maTaiLieu, this.document});

  @override
  State<ReportDocumentScreen> createState() => _ReportDocumentScreenState();
}

class _ReportDocumentScreenState extends State<ReportDocumentScreen> {
  final _api = SocialApi();
  ReportStatus? _status;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadStatus();
  }

  Future<void> _loadStatus() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final s = await _api.getReportStatus(widget.maTaiLieu);
      if (!mounted) return;
      setState(() {
        _status = s;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: SocialColors.background,
      appBar: const SocialAppBar(title: 'Chi tiết tài liệu', subtitle: 'Báo cáo vi phạm'),
      body: RefreshIndicator(
        onRefresh: _loadStatus,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
          children: [
            const SocialHeaderBanner(
              badge: 'BẢO VỆ CỘNG ĐỒNG',
              trailingBadge: 'LUỒNG 8',
              title: 'Báo cáo vi phạm & Tự động ẩn',
              subtitle: 'Cơ chế phòng vệ học thuật nhiều lớp, bảo vệ dữ liệu giảng đường.',
              icon: Icons.shield_outlined,
              gradient: SocialColors.dangerGradient,
            ),
            const SizedBox(height: 14),
            if (_loading)
              const Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator()))
            else if (_error != null)
              Column(
                children: [
                  Text(_error!, style: const TextStyle(color: SocialColors.danger), textAlign: TextAlign.center),
                  TextButton.icon(
                      onPressed: _loadStatus, icon: const Icon(Icons.refresh), label: const Text('Thử lại')),
                ],
              )
            else ...[
              _ProtectionCard(status: _status!),
              const SizedBox(height: 14),
              _buildFormCard(),
              const SizedBox(height: 14),
              const _ProcessCard(),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildFormCard() {
    final s = _status!;
    final doc = widget.document;
    final title = doc?.tieuDe ?? s.tieuDe;
    final sub = [doc?.tenMonHoc, if (doc != null) doc.fileLabel].whereType<String>().join(' • ');

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: SocialStyles.card(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.assignment_late_outlined, color: SocialColors.primaryDark, size: 20),
              const SizedBox(width: 6),
              const Expanded(child: Text('FORM GHI NHẬN VI PHẠM', style: SocialStyles.monoLabel)),
              SocialTag('ID: #DOC-${widget.maTaiLieu}', background: SocialColors.background),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: SocialColors.primarySoft, borderRadius: BorderRadius.circular(12)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(Icons.description_outlined, size: 14, color: SocialColors.primary),
                    SizedBox(width: 4),
                    Text('TÀI LIỆU BỊ PHẢN ÁNH',
                        style: TextStyle(fontSize: 11, color: SocialColors.primary, fontWeight: FontWeight.w700)),
                  ],
                ),
                const SizedBox(height: 6),
                Text('“$title”',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
                if (sub.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(sub, style: const TextStyle(fontSize: 12.5, color: SocialColors.textSecondary)),
                ],
              ],
            ),
          ),
          const SizedBox(height: 16),
          ReportFormWidget(
            loaiDoiTuong: 'tai_lieu',
            maTaiLieu: widget.maTaiLieu,
            disabled: s.daBaoCaoBoiToi || s.daAn,
            disabledReason: s.daBaoCaoBoiToi ? 'Bạn đã báo cáo tài liệu này' : 'Tài liệu đã bị ẩn',
            onSubmitted: (result) async {
              await _loadStatus();
              if (!mounted || !result.tuDongAn) return;
              showDialog(
                context: context,
                builder: (ctx) => AlertDialog(
                  icon: const Icon(Icons.visibility_off, color: SocialColors.danger, size: 36),
                  title: const Text('Tài liệu đã tự động ẩn'),
                  content: Text(
                    'Tài liệu đạt ${result.soBaoCao}/${result.nguongAn} báo cáo từ các tài khoản khác nhau '
                    'nên đã được rút khỏi kết quả tìm kiếm và chuyển cho Moderator xử lý.',
                  ),
                  actions: [
                    TextButton(
                      onPressed: () {
                        Navigator.pop(ctx);
                        Navigator.pop(context);
                      },
                      child: const Text('Đã hiểu'),
                    ),
                  ],
                ),
              );
            },
          ),
          if (!s.daAn && !s.daBaoCaoBoiToi) ...[
            const SizedBox(height: 8),
            Center(
              child: TextButton(
                onPressed: () => SocialNavigation.openDocumentDetail(context, widget.maTaiLieu),
                child: const Text('Xem lại tài liệu trước khi báo cáo'),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Thẻ đỏ "Cơ chế bảo vệ cộng đồng" + thanh tiến trình x/3 báo cáo.
class _ProtectionCard extends StatelessWidget {
  final ReportStatus status;
  const _ProtectionCard({required this.status});

  @override
  Widget build(BuildContext context) {
    final count = status.soBaoCao.clamp(0, status.nguongAn).toInt();
    final hidden = status.daAn;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: SocialColors.dangerSoft,
        borderRadius: BorderRadius.circular(SocialStyles.radius),
        border: Border.all(color: SocialColors.dangerBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: SocialColors.dangerBorder),
                ),
                child: const Icon(Icons.gpp_maybe_outlined, color: SocialColors.danger),
              ),
              const SizedBox(width: 10),
              const Expanded(
                child: Text(
                  'Cơ chế bảo vệ cộng đồng',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: SocialColors.danger),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(color: SocialColors.danger, borderRadius: BorderRadius.circular(12)),
                child: const Text('Trigger Realtime',
                    style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600)),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text.rich(
            TextSpan(
              style: const TextStyle(fontSize: 13, color: SocialColors.textPrimary, height: 1.4),
              children: [
                const TextSpan(text: 'Nếu tài liệu nhận đủ '),
                TextSpan(
                  text: '≥ ${status.nguongAn} báo cáo hợp lệ',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                const TextSpan(
                  text: ' từ các sinh viên độc lập, hệ thống lập tức khóa quyền truy cập công khai, '
                      'đổi trạng thái sang ',
                ),
                const TextSpan(
                  text: 'HIDDEN',
                  style: TextStyle(
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.w700,
                    color: SocialColors.danger,
                  ),
                ),
                const TextSpan(text: ' và đưa vào hàng đợi kiểm duyệt ưu tiên.'),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.circle, size: 10, color: SocialColors.danger),
                    const SizedBox(width: 6),
                    Text(
                      'Hiện tại: $count/${status.nguongAn} báo cáo',
                      style: const TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w700,
                        color: SocialColors.danger,
                      ),
                    ),
                    const Spacer(),
                    if (hidden)
                      const SocialTag('TÀI LIỆU ĐÃ ẨN',
                          background: SocialColors.dangerSoft, foreground: SocialColors.danger),
                  ],
                ),
                const SizedBox(height: 8),
                ClipRRect(
                  borderRadius: BorderRadius.circular(6),
                  child: LinearProgressIndicator(
                    value: status.nguongAn == 0 ? 0 : count / status.nguongAn,
                    minHeight: 9,
                    backgroundColor: SocialColors.dangerSoft,
                    color: SocialColors.danger,
                  ),
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    Text('Ngưỡng kích hoạt: ${status.nguongAn} phiếu', style: SocialStyles.monoLabel),
                    const Spacer(),
                    Icon(hidden ? Icons.visibility_off : Icons.visibility,
                        size: 14, color: hidden ? SocialColors.danger : SocialColors.success),
                    const SizedBox(width: 4),
                    Text(
                      hidden ? 'Đã tự động ẩn' : 'Đang hiển thị công khai',
                      style: SocialStyles.monoLabel
                          .copyWith(color: hidden ? SocialColors.danger : SocialColors.success),
                    ),
                  ],
                ),
                if (status.daBaoCaoBoiToi) ...[
                  const SizedBox(height: 8),
                  const Row(
                    children: [
                      Icon(Icons.check_circle, size: 16, color: SocialColors.success),
                      SizedBox(width: 6),
                      Text('Bạn đã gửi báo cáo cho tài liệu này', style: TextStyle(fontSize: 12.5)),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Các bước xử lý sau khi gửi báo cáo.
class _ProcessCard extends StatelessWidget {
  const _ProcessCard();

  @override
  Widget build(BuildContext context) {
    const steps = [
      (Icons.flag_outlined, 'Sinh viên gửi báo cáo', 'Mỗi tài khoản 1 lần / nội dung'),
      (Icons.bolt_outlined, 'Trigger kiểm tra ngưỡng', 'Đủ 3 người khác nhau → tự động HIDDEN'),
      (Icons.gavel_outlined, 'Moderator xử lý', 'Giữ nguyên / Ẩn / Xóa nội dung'),
      (Icons.lock_person_outlined, 'Admin xử lý tài khoản', 'Khóa tài khoản vi phạm nghiêm trọng'),
    ];
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: SocialColors.primarySoft, borderRadius: BorderRadius.circular(SocialStyles.radius)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            children: [
              Icon(Icons.account_tree_outlined, color: SocialColors.primaryDark),
              SizedBox(width: 8),
              Text('Quy trình xử lý báo cáo', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
            ],
          ),
          const SizedBox(height: 10),
          ...List.generate(steps.length, (i) {
            final (icon, title, desc) = steps[i];
            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(10)),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 14,
                    backgroundColor: SocialColors.primary,
                    child: Text('${i + 1}', style: const TextStyle(color: Colors.white, fontSize: 12)),
                  ),
                  const SizedBox(width: 10),
                  Icon(icon, size: 18, color: SocialColors.primaryDark),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
                        Text(desc, style: const TextStyle(fontSize: 12, color: SocialColors.textSecondary)),
                      ],
                    ),
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }
}
