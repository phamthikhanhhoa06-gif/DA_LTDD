import 'package:flutter/material.dart';

/// Bảng màu & style dùng chung cho luồng Search & Social,
/// lấy theo thiết kế Stitch "EduShare" (sr5, sr7, sr8).
class SocialColors {
  SocialColors._();

  static const primary = Color(0xFF0B57B7);
  static const primaryDark = Color(0xFF0A3D86);
  static const primarySoft = Color(0xFFE3EEFC);
  static const background = Color(0xFFF3F7FC);
  static const surface = Colors.white;
  static const border = Color(0xFFDCE6F3);
  static const textPrimary = Color(0xFF0F1B2D);
  static const textSecondary = Color(0xFF5B6B80);
  static const star = Color(0xFFF5A623);
  static const success = Color(0xFF1E9E5A);
  static const successSoft = Color(0xFFE5F6EC);
  static const danger = Color(0xFFD32F2F);
  static const dangerSoft = Color(0xFFFDECEC);
  static const dangerBorder = Color(0xFFF5C2C2);
  static const mono = Color(0xFF3A4A60);

  static const headerGradient = LinearGradient(
    colors: [Color(0xFF0A3D86), Color(0xFF1565C0)],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static const dangerGradient = LinearGradient(
    colors: [Color(0xFF0A3D86), Color(0xFF1E5BC6)],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );
}

class SocialStyles {
  SocialStyles._();

  static const double radius = 16;

  static BoxDecoration card({Color color = SocialColors.surface}) => BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(radius),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0B57B7).withValues(alpha: 0.06),
            blurRadius: 16,
            offset: const Offset(0, 4),
          ),
        ],
      );

  /// Chữ kiểu "monospace" nhỏ dùng cho nhãn kỹ thuật (LOCAL DB, CACHE...)
  static const TextStyle monoLabel = TextStyle(
    fontFamily: 'monospace',
    fontSize: 11,
    letterSpacing: 0.6,
    color: SocialColors.mono,
    fontWeight: FontWeight.w600,
  );

  static const TextStyle sectionTitle = TextStyle(
    fontSize: 13,
    letterSpacing: 1.1,
    fontWeight: FontWeight.w700,
    color: SocialColors.textPrimary,
  );

  static InputDecoration input(String hint) => InputDecoration(
        hintText: hint,
        hintStyle: const TextStyle(color: SocialColors.textSecondary, fontSize: 14),
        filled: true,
        fillColor: SocialColors.primarySoft.withValues(alpha: 0.55),
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide.none,
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: SocialColors.primary, width: 1.4),
        ),
      );
}

/// Định dạng "2 giờ trước", "Hôm qua"...
String timeAgo(DateTime time) {
  final diff = DateTime.now().difference(time.toLocal());
  if (diff.inSeconds < 60) return 'Vừa xong';
  if (diff.inMinutes < 60) return '${diff.inMinutes} phút trước';
  if (diff.inHours < 24) return '${diff.inHours} giờ trước';
  if (diff.inDays == 1) return 'Hôm qua';
  if (diff.inDays < 7) return '${diff.inDays} ngày trước';
  final t = time.toLocal();
  return '${t.day.toString().padLeft(2, '0')}/${t.month.toString().padLeft(2, '0')}/${t.year}';
}

/// 1400 → "1.4k"
String compactNumber(int n) {
  if (n >= 1000000) return '${(n / 1000000).toStringAsFixed(1)}M';
  if (n >= 1000) return '${(n / 1000).toStringAsFixed(n >= 10000 ? 0 : 1)}k';
  return '$n';
}

/// Nhãn bo tròn nhỏ (chip trạng thái / loại tài liệu)
class SocialTag extends StatelessWidget {
  final String text;
  final Color background;
  final Color foreground;
  final IconData? icon;

  const SocialTag(
    this.text, {
    super.key,
    this.background = SocialColors.primarySoft,
    this.foreground = SocialColors.primaryDark,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(color: background, borderRadius: BorderRadius.circular(6)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 12, color: foreground),
            const SizedBox(width: 4),
          ],
          Text(
            text,
            style: TextStyle(fontSize: 11, color: foreground, fontWeight: FontWeight.w600),
          ),
        ],
      ),
    );
  }
}

/// Header gradient giống các banner "Quy trình X" trong thiết kế Stitch.
class SocialHeaderBanner extends StatelessWidget {
  final String badge;
  final String? trailingBadge;
  final String title;
  final String subtitle;
  final List<String> footerTags;
  final IconData icon;
  final Gradient gradient;

  const SocialHeaderBanner({
    super.key,
    required this.badge,
    required this.title,
    required this.subtitle,
    this.trailingBadge,
    this.footerTags = const [],
    this.icon = Icons.search,
    this.gradient = SocialColors.headerGradient,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: gradient,
        borderRadius: BorderRadius.circular(SocialStyles.radius),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _pill(Icons.circle, badge, iconSize: 8),
              const Spacer(),
              if (trailingBadge != null) _pill(Icons.bolt, trailingBadge!),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Icon(icon, color: Colors.white, size: 22),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 19,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(subtitle, style: TextStyle(color: Colors.white.withValues(alpha: 0.85), fontSize: 13)),
          if (footerTags.isNotEmpty) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 12,
              runSpacing: 4,
              children: footerTags
                  .map((t) => Text(
                        t,
                        style: TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 11,
                          letterSpacing: 0.6,
                          color: Colors.white.withValues(alpha: 0.85),
                        ),
                      ))
                  .toList(),
            ),
          ],
        ],
      ),
    );
  }

  Widget _pill(IconData icon, String text, {double iconSize = 12}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.16),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: iconSize, color: Colors.white),
          const SizedBox(width: 6),
          Text(
            text,
            style: const TextStyle(
              fontFamily: 'monospace',
              fontSize: 11,
              letterSpacing: 0.8,
              color: Colors.white,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}
