import 'package:flutter/material.dart';

import '../models/document_model.dart';
import '../services/local_history_service.dart';
import '../social_navigation.dart';
import '../social_theme.dart';
import '../widgets/comment_section_widget.dart';
import '../widgets/rating_section_widget.dart';

/// Màn "Bình luận & Đánh giá" của 1 tài liệu (thiết kế Stitch sr7).
class DocumentCommunityScreen extends StatefulWidget {
  final int maTaiLieu;
  final DocumentModel? document;

  const DocumentCommunityScreen({super.key, required this.maTaiLieu, this.document});

  @override
  State<DocumentCommunityScreen> createState() => _DocumentCommunityScreenState();
}

class _DocumentCommunityScreenState extends State<DocumentCommunityScreen> {
  final _local = LocalHistoryService();
  bool _saved = false;

  @override
  void initState() {
    super.initState();
    _local.isSaved(widget.maTaiLieu).then((v) {
      if (mounted) setState(() => _saved = v);
    });
  }

  Future<void> _toggleSave() async {
    final doc = widget.document;
    if (doc == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Mở tài liệu từ danh sách tìm kiếm để lưu')),
      );
      return;
    }
    final saved = await _local.toggleSaved(doc);
    if (!mounted) return;
    setState(() => _saved = saved);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(saved ? 'Đã lưu vào "Tài liệu đã lưu"' : 'Đã bỏ lưu')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final doc = widget.document;

    return Scaffold(
      backgroundColor: SocialColors.background,
      appBar: SocialAppBar(
        title: 'Chi tiết tài liệu',
        subtitle: 'Bình luận & đánh giá',
        actions: [
          IconButton(
            tooltip: _saved ? 'Bỏ lưu' : 'Lưu',
            onPressed: _toggleSave,
            icon: Icon(_saved ? Icons.bookmark : Icons.bookmark_border, color: SocialColors.primaryDark),
          ),
          IconButton(
            tooltip: 'Báo cáo vi phạm',
            onPressed: () => SocialNavigation.openReport(context, widget.maTaiLieu, document: doc),
            icon: const Icon(Icons.flag_outlined, color: SocialColors.danger),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        children: [
          const SocialHeaderBanner(
            badge: 'GIAI ĐOẠN KIỂM CHỨNG CỘNG ĐỒNG',
            trailingBadge: 'BƯỚC 07',
            title: 'Quy trình 7: Bình luận & Đánh giá',
            subtitle: 'Chia sẻ trải nghiệm để giúp sinh viên khác chọn đúng tài liệu.',
            icon: Icons.rate_review_outlined,
          ),
          const SizedBox(height: 14),
          if (doc != null) _DocumentHeader(document: doc),
          if (doc != null) const SizedBox(height: 14),
          RatingSectionWidget(maTaiLieu: widget.maTaiLieu),
          const SizedBox(height: 16),
          CommentSectionWidget(maTaiLieu: widget.maTaiLieu),
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: () => SocialNavigation.openDocumentDetail(context, widget.maTaiLieu),
            style: FilledButton.styleFrom(
              backgroundColor: SocialColors.primaryDark,
              minimumSize: const Size.fromHeight(50),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            ),
            icon: const Icon(Icons.chrome_reader_mode_outlined),
            label: const Text('Mở tài liệu (xem trước / tải về)'),
          ),
        ],
      ),
    );
  }
}

class _DocumentHeader extends StatelessWidget {
  final DocumentModel document;
  const _DocumentHeader({required this.document});

  @override
  Widget build(BuildContext context) {
    final d = document;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: SocialStyles.card(),
      child: Row(
        children: [
          Container(
            width: 52,
            height: 60,
            decoration: BoxDecoration(color: SocialColors.primarySoft, borderRadius: BorderRadius.circular(12)),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.description_outlined, color: SocialColors.primaryDark),
                Text(d.fileLabel,
                    style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: SocialColors.primaryDark)),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 6,
                  children: [
                    if (d.maCodeMon != null) SocialTag(d.maCodeMon!),
                    if (d.tenMonHoc != null)
                      Text(d.tenMonHoc!, style: const TextStyle(fontSize: 12.5, color: SocialColors.textSecondary)),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  d.tieuDe,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    const Icon(Icons.school_outlined, size: 15, color: SocialColors.textSecondary),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        'Tác giả: ${d.tenNguoiDang ?? 'Ẩn danh'}${d.namHoc != null ? ' (${d.namHoc})' : ''}',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 13),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
