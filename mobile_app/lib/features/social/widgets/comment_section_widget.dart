import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../../../core/api_client.dart';
import '../models/comment_model.dart';
import '../services/social_api.dart';
import '../social_theme.dart';
import 'report_dialog_widget.dart';

/// Khối "Cộng đồng thảo luận" (sr7): viết bình luận, trả lời, xóa, báo cáo.
class CommentSectionWidget extends StatefulWidget {
  final int maTaiLieu;
  const CommentSectionWidget({super.key, required this.maTaiLieu});

  @override
  State<CommentSectionWidget> createState() => _CommentSectionWidgetState();
}

class _CommentSectionWidgetState extends State<CommentSectionWidget> {
  static const int _pageSize = 5;

  final _api = SocialApi();
  final _input = TextEditingController();
  final _inputFocus = FocusNode();

  List<CommentModel> _comments = [];
  int _total = 0;
  int _visible = _pageSize;
  bool _loading = true;
  bool _sending = false;
  String? _error;
  CommentModel? _replyTo;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _input.dispose();
    _inputFocus.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final (items, total) = await _api.getComments(widget.maTaiLieu);
      if (!mounted) return;
      setState(() {
        _comments = items;
        _total = total;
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

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty) return;
    setState(() => _sending = true);
    try {
      final created = await _api.postComment(
        widget.maTaiLieu,
        CommentModel.draft(maTaiLieu: widget.maTaiLieu, noiDung: text, maBinhLuanGoc: _replyTo?.maBinhLuan),
      );
      _input.clear();
      _inputFocus.unfocus();
      setState(() => _replyTo = null);
      if (created.noiDung != text) {
        _snack('Bình luận đã được gửi (một số từ ngữ không phù hợp đã được lọc)');
      }
      await _load();
    } on ApiException catch (e) {
      _snack(e.message);
    } catch (e) {
      _snack('Lỗi: $e');
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _delete(CommentModel c) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Xóa bình luận?'),
        content: const Text('Bình luận sẽ bị ẩn khỏi cuộc thảo luận.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Hủy')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: SocialColors.danger),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Xóa'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await _api.deleteComment(c.maBinhLuan);
      _snack('Đã xóa bình luận');
      await _load();
    } on ApiException catch (e) {
      _snack(e.message);
    }
  }

  void _reply(CommentModel c) {
    setState(() => _replyTo = c);
    _inputFocus.requestFocus();
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  @override
  Widget build(BuildContext context) {
    final shown = _comments.take(_visible).toList();
    final remaining = _comments.length - shown.length;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: SocialStyles.card(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.forum_outlined, color: SocialColors.primaryDark),
              const SizedBox(width: 8),
              const Expanded(
                child: Text('Cộng đồng thảo luận', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
              ),
              SocialTag('$_total bình luận'),
            ],
          ),
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
            decoration: BoxDecoration(color: SocialColors.primarySoft, borderRadius: BorderRadius.circular(8)),
            child: const Row(
              children: [
                Icon(Icons.shield_outlined, size: 16, color: SocialColors.primaryDark),
                SizedBox(width: 6),
                Expanded(
                  child: Text(
                    'Hệ thống tự động lọc từ cấm & chống spam',
                    style: TextStyle(fontSize: 12.5, color: SocialColors.textPrimary),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          _buildComposer(),
          const SizedBox(height: 12),
          if (_loading)
            const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()))
          else if (_error != null)
            Center(
              child: Column(
                children: [
                  Text(_error!, style: const TextStyle(color: SocialColors.danger), textAlign: TextAlign.center),
                  TextButton.icon(onPressed: _load, icon: const Icon(Icons.refresh), label: const Text('Thử lại')),
                ],
              ),
            )
          else if (_comments.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 20),
              child: Center(
                child: Text('Chưa có bình luận nào. Hãy là người đầu tiên!',
                    style: TextStyle(color: SocialColors.textSecondary)),
              ),
            )
          else ...[
            ...shown.map((c) => _CommentThread(
                  comment: c,
                  onReply: _reply,
                  onDelete: _delete,
                  onReport: (x) => showReportCommentSheet(context: context, maBinhLuan: x.maBinhLuan),
                )),
            if (remaining > 0)
              Center(
                child: TextButton.icon(
                  style: TextButton.styleFrom(
                    backgroundColor: SocialColors.primarySoft,
                    foregroundColor: SocialColors.primaryDark,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                  onPressed: () => setState(() => _visible += _pageSize),
                  icon: const Icon(Icons.expand_more),
                  label: Text('Xem thêm $remaining bình luận cũ hơn', style: SocialStyles.monoLabel),
                ),
              ),
          ],
        ],
      ),
    );
  }

  Widget _buildComposer() {
    final user = FirebaseAuth.instance.currentUser;
    final source = user?.displayName?.isNotEmpty == true ? user!.displayName! : (user?.email ?? 'ME');
    final initials = (source.length >= 2 ? source.substring(0, 2) : source).toUpperCase();

    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(color: SocialColors.primarySoft, borderRadius: BorderRadius.circular(12)),
      child: Column(
        children: [
          if (_replyTo != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Row(
                children: [
                  const Icon(Icons.reply, size: 16, color: SocialColors.primary),
                  const SizedBox(width: 4),
                  Expanded(
                    child: Text(
                      'Đang trả lời ${_replyTo!.displayName}',
                      style: const TextStyle(fontSize: 12.5, color: SocialColors.primary),
                    ),
                  ),
                  InkWell(
                    onTap: () => setState(() => _replyTo = null),
                    child: const Icon(Icons.close, size: 16),
                  ),
                ],
              ),
            ),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              CircleAvatar(
                radius: 20,
                backgroundColor: SocialColors.primary,
                child: Text(initials, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _input,
                  focusNode: _inputFocus,
                  minLines: 1,
                  maxLines: 4,
                  maxLength: 2000,
                  decoration: InputDecoration(
                    hintText: _replyTo == null
                        ? 'Viết thắc mắc hoặc lời cảm ơn đến tác giả...'
                        : 'Viết câu trả lời...',
                    counterText: '',
                    filled: true,
                    fillColor: Colors.white,
                    contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(10),
                      borderSide: BorderSide.none,
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              const SizedBox(width: 50),
              const Icon(Icons.emoji_emotions_outlined, size: 20, color: SocialColors.textSecondary),
              const Spacer(),
              FilledButton(
                onPressed: _sending ? null : _send,
                style: FilledButton.styleFrom(
                  backgroundColor: SocialColors.primaryDark,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
                child: _sending
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                      )
                    : const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text('Đăng', style: TextStyle(fontWeight: FontWeight.w700)),
                          SizedBox(width: 4),
                          Icon(Icons.arrow_forward, size: 16),
                        ],
                      ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// 1 bình luận gốc + các câu trả lời lồng bên trong.
class _CommentThread extends StatelessWidget {
  final CommentModel comment;
  final ValueChanged<CommentModel> onReply;
  final ValueChanged<CommentModel> onDelete;
  final ValueChanged<CommentModel> onReport;

  const _CommentThread({
    required this.comment,
    required this.onReply,
    required this.onDelete,
    required this.onReport,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: SocialColors.primarySoft, borderRadius: BorderRadius.circular(14)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _CommentTile(comment: comment, onReply: onReply, onDelete: onDelete, onReport: onReport),
          ...comment.replies.map(
            (r) => Container(
              margin: const EdgeInsets.only(top: 10, left: 24),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12)),
              child: _CommentTile(
                comment: r,
                // Trả lời 1 câu trả lời → vẫn gắn vào bình luận gốc (backend tự xử lý)
                onReply: onReply,
                onDelete: onDelete,
                onReport: onReport,
                isReply: true,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CommentTile extends StatelessWidget {
  final CommentModel comment;
  final ValueChanged<CommentModel> onReply;
  final ValueChanged<CommentModel> onDelete;
  final ValueChanged<CommentModel> onReport;
  final bool isReply;

  const _CommentTile({
    required this.comment,
    required this.onReply,
    required this.onDelete,
    required this.onReport,
    this.isReply = false,
  });

  @override
  Widget build(BuildContext context) {
    final c = comment;

    if (c.daXoa) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 4),
        child: Text('Bình luận đã bị xóa',
            style: TextStyle(fontStyle: FontStyle.italic, color: SocialColors.textSecondary)),
      );
    }

    final badge = c.vaiTro == 'admin'
        ? 'Quản trị viên'
        : c.vaiTro == 'moderator'
            ? 'Kiểm duyệt viên'
            : (c.namHoc != null ? 'Sinh viên ${c.namHoc}' : 'Sinh viên');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CircleAvatar(
              radius: isReply ? 16 : 19,
              backgroundColor: SocialColors.primary.withValues(alpha: 0.15),
              backgroundImage: c.linkAnhDaiDien != null && c.linkAnhDaiDien!.startsWith('http')
                  ? NetworkImage(c.linkAnhDaiDien!)
                  : null,
              child: c.linkAnhDaiDien != null && c.linkAnhDaiDien!.startsWith('http')
                  ? null
                  : Text(c.initials,
                      style: const TextStyle(fontWeight: FontWeight.w700, color: SocialColors.primaryDark)),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 6,
                    runSpacing: 2,
                    children: [
                      Text(c.displayName, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
                      if (c.laTacGia)
                        const SocialTag(
                          'Tác giả',
                          icon: Icons.verified,
                          background: SocialColors.primaryDark,
                          foreground: Colors.white,
                        )
                      else
                        SocialTag(badge, background: Colors.white.withValues(alpha: 0.7)),
                    ],
                  ),
                  Text(timeAgo(c.ngayTao),
                      style: const TextStyle(fontSize: 12, color: SocialColors.textSecondary)),
                ],
              ),
            ),
            PopupMenuButton<String>(
              icon: const Icon(Icons.more_vert, size: 20),
              onSelected: (v) {
                if (v == 'delete') onDelete(c);
                if (v == 'report') onReport(c);
              },
              itemBuilder: (_) => [
                if (c.laCuaToi)
                  const PopupMenuItem(
                    value: 'delete',
                    child: ListTile(
                      dense: true,
                      leading: Icon(Icons.delete_outline, color: SocialColors.danger),
                      title: Text('Xóa bình luận'),
                    ),
                  )
                else
                  const PopupMenuItem(
                    value: 'report',
                    child: ListTile(
                      dense: true,
                      leading: Icon(Icons.flag_outlined, color: SocialColors.danger),
                      title: Text('Báo cáo vi phạm'),
                    ),
                  ),
              ],
            ),
          ],
        ),
        Padding(
          padding: EdgeInsets.only(left: isReply ? 42 : 48, top: 4),
          child: Text(c.noiDung, style: const TextStyle(fontSize: 15, height: 1.35)),
        ),
        Padding(
          padding: EdgeInsets.only(left: isReply ? 34 : 40),
          child: TextButton.icon(
            onPressed: () => onReply(c),
            style: TextButton.styleFrom(
              foregroundColor: SocialColors.primary,
              visualDensity: VisualDensity.compact,
            ),
            icon: const Icon(Icons.reply, size: 16),
            label: Text(isReply ? 'Phản hồi' : 'Trả lời', style: const TextStyle(fontSize: 13)),
          ),
        ),
      ],
    );
  }
}
