import 'package:flutter/material.dart';

import '../../../core/api_client.dart';
import '../models/rating_model.dart';
import '../services/social_api.dart';
import '../social_theme.dart';

/// Khối "Đánh giá tài liệu" (sr7): điểm TB + phân bố sao + form chấm 1–5 sao.
class RatingSectionWidget extends StatefulWidget {
  final int maTaiLieu;

  /// Gọi sau khi gửi đánh giá thành công (để màn cha cập nhật điểm).
  final VoidCallback? onRated;

  const RatingSectionWidget({super.key, required this.maTaiLieu, this.onRated});

  @override
  State<RatingSectionWidget> createState() => _RatingSectionWidgetState();
}

class _RatingSectionWidgetState extends State<RatingSectionWidget> {
  final _api = SocialApi();
  final _nhanXet = TextEditingController();

  RatingSummary? _summary;
  bool _loading = true;
  bool _submitting = false;
  String? _error;
  int _selected = 0;

  static const _labels = {
    1: 'Rất tệ - Không đúng nội dung (1/5)',
    2: 'Chưa tốt - Thiếu nhiều phần (2/5)',
    3: 'Tạm được - Dùng tham khảo (3/5)',
    4: 'Tốt - Khá sát thực tế (4/5)',
    5: 'Tuyệt vời - Rất sát thực tế (5/5)',
  };

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _nhanXet.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final s = await _api.getRatingSummary(widget.maTaiLieu);
      if (!mounted) return;
      setState(() {
        _summary = s;
        _selected = s.soSaoCuaToi ?? 0;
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

  Future<void> _submit() async {
    if (_selected == 0) {
      _snack('Vui lòng chọn số sao');
      return;
    }
    final text = _nhanXet.text.trim();
    if (text.isNotEmpty && text.length < 10) {
      _snack('Nhận xét tối thiểu 10 ký tự');
      return;
    }
    setState(() => _submitting = true);
    try {
      await _api.postRating(widget.maTaiLieu, RatingModel(soSao: _selected, nhanXet: text));
      _snack('Cảm ơn bạn đã đánh giá!');
      _nhanXet.clear();
      widget.onRated?.call();
      await _load();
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
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: SocialStyles.card(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.stars_outlined, color: SocialColors.primaryDark),
              const SizedBox(width: 8),
              const Expanded(
                child: Text('Đánh giá tài liệu', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
              ),
              SocialTag('Học thuật chính khóa', background: SocialColors.primarySoft.withValues(alpha: 0.7)),
            ],
          ),
          const SizedBox(height: 12),
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_error != null)
            _ErrorRetry(message: _error!, onRetry: _load)
          else ...[
            _SummaryBox(summary: _summary!),
            const SizedBox(height: 12),
            const _RuleNote(),
            const SizedBox(height: 16),
            _buildForm(),
          ],
        ],
      ),
    );
  }

  Widget _buildForm() {
    final s = _summary!;
    if (s.laChuTaiLieu) {
      return const _InfoLine(
        icon: Icons.person_off_outlined,
        text: 'Đây là tài liệu của bạn — tác giả không được tự đánh giá.',
      );
    }
    final locked = s.daDanhGia;
    return Column(
      children: [
        const Text('Xếp hạng của bạn', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
        const SizedBox(height: 4),
        Text(
          locked ? 'Bạn đã đánh giá tài liệu này' : 'Chạm vào sao để đánh giá độ chuẩn xác của tài liệu',
          style: const TextStyle(color: SocialColors.textSecondary, fontSize: 13),
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: 8),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: List.generate(5, (i) {
            final star = i + 1;
            final filled = star <= _selected;
            return IconButton(
              iconSize: 38,
              onPressed: locked ? null : () => setState(() => _selected = star),
              icon: Icon(
                filled ? Icons.star_rounded : Icons.star_border_rounded,
                color: filled ? SocialColors.star : SocialColors.primary,
              ),
            );
          }),
        ),
        if (_selected > 0)
          Text(
            _labels[_selected]!,
            style: SocialStyles.monoLabel.copyWith(color: SocialColors.primary, fontSize: 12),
          ),
        if (locked && (s.nhanXetCuaToi ?? '').isNotEmpty) ...[
          const SizedBox(height: 10),
          _InfoLine(icon: Icons.format_quote, text: s.nhanXetCuaToi!),
        ],
        if (!locked) ...[
          const SizedBox(height: 12),
          TextField(
            controller: _nhanXet,
            maxLines: 3,
            maxLength: 1000,
            decoration: SocialStyles.input(
              'Nhận xét chi tiết: Tài liệu có đủ bài tập, lời giải rõ ràng hay bám sát đề cương không?...',
            ),
          ),
          Row(
            children: [
              const Expanded(
                child: Text('Tối thiểu 10 ký tự', style: SocialStyles.monoLabel),
              ),
              FilledButton.icon(
                onPressed: _submitting ? null : _submit,
                style: FilledButton.styleFrom(
                  backgroundColor: SocialColors.primaryDark,
                  minimumSize: const Size(0, 48),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                icon: _submitting
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                      )
                    : const Icon(Icons.play_arrow_rounded, size: 20),
                label: const Text('Gửi đánh giá', style: TextStyle(fontWeight: FontWeight.w600)),
              ),
            ],
          ),
        ],
      ],
    );
  }
}

class _SummaryBox extends StatelessWidget {
  final RatingSummary summary;
  const _SummaryBox({required this.summary});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: SocialColors.primarySoft, borderRadius: BorderRadius.circular(12)),
      child: Row(
        children: [
          SizedBox(
            width: 110,
            child: Column(
              children: [
                Text(
                  summary.diemTrungBinh.toStringAsFixed(1),
                  style: const TextStyle(
                    fontSize: 32,
                    fontWeight: FontWeight.w800,
                    color: SocialColors.primaryDark,
                  ),
                ),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: List.generate(5, (i) {
                    final v = summary.diemTrungBinh - i;
                    return Icon(
                      v >= 1
                          ? Icons.star_rounded
                          : v >= 0.5
                              ? Icons.star_half_rounded
                              : Icons.star_border_rounded,
                      size: 16,
                      color: SocialColors.primary,
                    );
                  }),
                ),
                const SizedBox(height: 4),
                Text('${summary.soLuot} lượt đánh giá', style: SocialStyles.monoLabel.copyWith(fontSize: 10)),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              children: [5, 4, 3, 2, 1].map((star) {
                final p = summary.percentOf(star);
                return Padding(
                  padding: const EdgeInsets.symmetric(vertical: 2),
                  child: Row(
                    children: [
                      SizedBox(width: 14, child: Text('$star', style: SocialStyles.monoLabel)),
                      Expanded(
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(4),
                          child: LinearProgressIndicator(
                            value: p,
                            minHeight: 7,
                            backgroundColor: Colors.white,
                            color: SocialColors.primaryDark,
                          ),
                        ),
                      ),
                      SizedBox(
                        width: 38,
                        child: Text(
                          '${(p * 100).round()}%',
                          textAlign: TextAlign.right,
                          style: SocialStyles.monoLabel,
                        ),
                      ),
                    ],
                  ),
                );
              }).toList(),
            ),
          ),
        ],
      ),
    );
  }
}

class _RuleNote extends StatelessWidget {
  const _RuleNote();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: SocialColors.background,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: SocialColors.border),
      ),
      child: const Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.verified_user_outlined, size: 18, color: SocialColors.primaryDark),
          SizedBox(width: 8),
          Expanded(
            child: Text.rich(
              TextSpan(
                style: TextStyle(fontSize: 12.5, color: SocialColors.textPrimary),
                children: [
                  TextSpan(text: 'Ràng buộc hệ thống chất lượng:\n', style: TextStyle(fontWeight: FontWeight.w600)),
                  TextSpan(text: 'Mỗi sinh viên chỉ đánh giá '),
                  TextSpan(
                    text: '1 lần duy nhất',
                    style: TextStyle(color: SocialColors.primary, fontWeight: FontWeight.w700),
                  ),
                  TextSpan(text: ' • Tác giả không được tự đánh giá tài liệu.'),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _InfoLine extends StatelessWidget {
  final IconData icon;
  final String text;
  const _InfoLine({required this.icon, required this.text});

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: SocialColors.background, borderRadius: BorderRadius.circular(10)),
        child: Row(
          children: [
            Icon(icon, size: 18, color: SocialColors.textSecondary),
            const SizedBox(width: 8),
            Expanded(child: Text(text, style: const TextStyle(color: SocialColors.textSecondary))),
          ],
        ),
      );
}

class _ErrorRetry extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;
  const _ErrorRetry({required this.message, required this.onRetry});

  @override
  Widget build(BuildContext context) => Column(
        children: [
          Text(message, style: const TextStyle(color: SocialColors.danger), textAlign: TextAlign.center),
          TextButton.icon(onPressed: onRetry, icon: const Icon(Icons.refresh), label: const Text('Thử lại')),
        ],
      );
}
