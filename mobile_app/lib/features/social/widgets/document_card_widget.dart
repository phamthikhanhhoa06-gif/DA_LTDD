import 'package:flutter/material.dart';

import '../models/document_model.dart';
import '../social_theme.dart';

/// Thẻ tài liệu trong kết quả tìm kiếm (theo thiết kế Stitch sr5).
class DocumentCardWidget extends StatelessWidget {
  final DocumentModel document;
  final VoidCallback? onTap;
  final VoidCallback? onRead;
  final VoidCallback? onDownload;
  final VoidCallback? onRatingTap;
  final VoidCallback? onBookmark;
  final bool isSaved;

  const DocumentCardWidget({
    super.key,
    required this.document,
    this.onTap,
    this.onRead,
    this.onDownload,
    this.onRatingTap,
    this.onBookmark,
    this.isSaved = false,
  });

  @override
  Widget build(BuildContext context) {
    final d = document;
    final subtitle = [d.tenTruong, d.tenMonHoc].whereType<String>().join(' • ');
    final meta = [
      if (d.tenGiangVien != null) 'GV: ${d.tenGiangVien}',
      if (d.namHoc != null) d.namHoc!,
      if (d.tenNguoiDang != null) 'Đăng bởi ${d.tenNguoiDang}',
    ].join('  •  ');

    return Container(
      margin: const EdgeInsets.fromLTRB(16, 0, 16, 14),
      decoration: SocialStyles.card(),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(SocialStyles.radius),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _FileIcon(label: d.fileLabel),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Wrap(
                            spacing: 6,
                            runSpacing: 4,
                            children: [
                              const SocialTag(
                                'Approved',
                                icon: Icons.verified_outlined,
                                background: SocialColors.successSoft,
                                foreground: SocialColors.success,
                              ),
                              if (d.tenLoai != null) SocialTag(d.tenLoai!),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(
                            d.tieuDe,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 17,
                              height: 1.25,
                              fontWeight: FontWeight.w700,
                              color: SocialColors.textPrimary,
                            ),
                          ),
                          if (subtitle.isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Text(
                              subtitle,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 13, color: SocialColors.textSecondary),
                            ),
                          ],
                        ],
                      ),
                    ),
                    IconButton(
                      tooltip: isSaved ? 'Bỏ lưu' : 'Lưu tài liệu',
                      visualDensity: VisualDensity.compact,
                      onPressed: onBookmark,
                      icon: Icon(
                        isSaved ? Icons.bookmark : Icons.bookmark_border,
                        color: isSaved ? SocialColors.primary : SocialColors.textPrimary,
                      ),
                    ),
                  ],
                ),
                if ((d.moTa ?? '').isNotEmpty || meta.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: SocialColors.background,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if ((d.moTa ?? '').isNotEmpty)
                          Text(
                            d.moTa!,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 13, color: SocialColors.textPrimary),
                          ),
                        if (meta.isNotEmpty) ...[
                          if ((d.moTa ?? '').isNotEmpty) const SizedBox(height: 6),
                          Text(meta, style: SocialStyles.monoLabel.copyWith(fontSize: 10.5)),
                        ],
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(child: _Stats(document: d, onRatingTap: onRatingTap)),
                    const SizedBox(width: 8),
                    _SoftButton(icon: Icons.visibility_outlined, label: 'Đọc', onPressed: onRead),
                    const SizedBox(width: 8),
                    _FilledButton(icon: Icons.download, label: 'Tải về', onPressed: onDownload),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Điểm đánh giá + lượt tải (tự xuống dòng khi màn hình hẹp).
class _Stats extends StatelessWidget {
  final DocumentModel document;
  final VoidCallback? onRatingTap;
  const _Stats({required this.document, this.onRatingTap});

  @override
  Widget build(BuildContext context) {
    final d = document;
    return Wrap(
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: 12,
      runSpacing: 2,
      children: [
        InkWell(
          onTap: onRatingTap,
          borderRadius: BorderRadius.circular(8),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 2),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.star_border_rounded, color: SocialColors.star, size: 20),
                const SizedBox(width: 3),
                Text(
                  d.diemDanhGiaTb.toStringAsFixed(1),
                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                ),
                Text(
                  ' (${d.soLuotDanhGia})',
                  style: const TextStyle(color: SocialColors.textSecondary, fontSize: 13),
                ),
              ],
            ),
          ),
        ),
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.download_rounded, size: 18, color: SocialColors.primary),
            Text(
              ' ${compactNumber(d.luotTai)}',
              style: const TextStyle(color: SocialColors.primary, fontWeight: FontWeight.w700, fontSize: 14),
            ),
            const Text(' tải', style: TextStyle(color: SocialColors.textSecondary, fontSize: 13)),
          ],
        ),
      ],
    );
  }
}

class _FileIcon extends StatelessWidget {
  final String label;
  const _FileIcon({required this.label});

  @override
  Widget build(BuildContext context) {
    final isPdf = label == 'PDF';
    return Container(
      width: 56,
      height: 64,
      decoration: BoxDecoration(
        color: SocialColors.primarySoft,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            isPdf ? Icons.picture_as_pdf_outlined : Icons.menu_book_outlined,
            color: SocialColors.primaryDark,
            size: 24,
          ),
          const SizedBox(height: 4),
          Text(
            label.length > 5 ? label.substring(0, 5) : label,
            style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: SocialColors.primaryDark),
          ),
        ],
      ),
    );
  }
}

class _SoftButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback? onPressed;
  const _SoftButton({required this.icon, required this.label, this.onPressed});

  @override
  Widget build(BuildContext context) {
    return TextButton.icon(
      onPressed: onPressed,
      style: TextButton.styleFrom(
        backgroundColor: SocialColors.primarySoft,
        foregroundColor: SocialColors.primaryDark,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        minimumSize: const Size(0, 38),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
      icon: Icon(icon, size: 18),
      label: Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
    );
  }
}

class _FilledButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback? onPressed;
  const _FilledButton({required this.icon, required this.label, this.onPressed});

  @override
  Widget build(BuildContext context) {
    return FilledButton.icon(
      onPressed: onPressed,
      style: FilledButton.styleFrom(
        backgroundColor: SocialColors.primaryDark,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        minimumSize: const Size(0, 38),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
      icon: Icon(icon, size: 18),
      label: Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
    );
  }
}
