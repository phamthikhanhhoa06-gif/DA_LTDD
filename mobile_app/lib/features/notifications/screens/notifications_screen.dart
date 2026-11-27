import 'package:flutter/material.dart';

import '../../document/screens/document_detail_screen.dart';
import '../../feedback/screens/feedback_screen.dart';
import '../models/notification_model.dart';
import '../services/notification_service.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  final NotificationService _service = NotificationService();
  final ScrollController _scrollController = ScrollController();

  static const int _pageSize = 20;

  String _selectedFilter = 'all'; // all, moderation, interaction, system
  List<NotificationModel> _items = [];
  int _page = 1;
  int _total = 0;
  int _unreadCount = 0;
  bool _hasMore = false;

  bool _isLoading = true;
  bool _isLoadingMore = false;
  bool _isMarkingAll = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    _loadNotifications(reset: true);
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    super.dispose();
  }

  /// UC9.1 A2: Tự động tải thêm trang cũ khi cuộn gần cuối danh sách
  void _onScroll() {
    if (_scrollController.position.pixels >=
            _scrollController.position.maxScrollExtent - 200 &&
        !_isLoading &&
        !_isLoadingMore &&
        _hasMore) {
      _loadNotifications(reset: false);
    }
  }

  Future<void> _loadNotifications({required bool reset}) async {
    if (reset) {
      setState(() {
        _isLoading = true;
        _errorMessage = null;
        _page = 1;
      });
    } else {
      if (_isLoadingMore || !_hasMore) return;
      setState(() {
        _isLoadingMore = true;
      });
    }

    try {
      final nextPage = reset ? 1 : _page + 1;
      final result = await _service.fetchNotificationsPage(
        page: nextPage,
        limit: _pageSize,
        category: _selectedFilter == 'all' ? null : _selectedFilter,
      );

      if (!mounted) return;
      setState(() {
        if (reset) {
          _items = result.items;
        } else {
          final existingIds = _items.map((e) => e.maThongBao).toSet();
          final newOnes = result.items
              .where((e) => !existingIds.contains(e.maThongBao))
              .toList();
          _items = [..._items, ...newOnes];
        }
        _page = result.page;
        _total = result.total;
        _unreadCount = result.unreadCount;
        _hasMore = result.hasMore;
        _isLoading = false;
        _isLoadingMore = false;
        _errorMessage = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _isLoadingMore = false;
        if (reset) {
          _errorMessage = e.toString().replaceFirst('Exception: ', '');
        }
      });
      if (!reset) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể tải thêm thông báo: $e')),
        );
      }
    }
  }

  void _onSelectFilter(String filter) {
    if (_selectedFilter == filter) return;
    setState(() {
      _selectedFilter = filter;
    });
    _loadNotifications(reset: true);
  }

  Future<void> _markAllAsRead() async {
    if (_isMarkingAll || _unreadCount == 0) return;

    setState(() => _isMarkingAll = true);
    try {
      await _service.markAllAsRead();
      if (!mounted) return;
      setState(() {
        for (final item in _items) {
          item.daDoc = true;
        }
        _unreadCount = 0;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Đã đánh dấu tất cả thông báo là đã đọc'),
          behavior: SnackBarBehavior.floating,
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Lỗi cập nhật trạng thái: $e'),
          backgroundColor: Colors.red,
        ),
      );
    } finally {
      if (mounted) setState(() => _isMarkingAll = false);
    }
  }

  /// UC9.2: Đánh dấu đã đọc & điều hướng sâu (Deep-link) theo loại đối tượng
  Future<void> _handleNotificationTap(NotificationModel item) async {
    if (!item.daDoc) {
      setState(() {
        item.daDoc = true;
        if (_unreadCount > 0) _unreadCount--;
      });
      try {
        await _service.markAsRead(item.maThongBao);
        if (mounted) {
          setState(() {
            _unreadCount = _service.unreadCountNotifier.value;
          });
        }
      } catch (_) {
        // Không chặn trải nghiệm xem chi tiết nếu mạng chập chờn
      }
    }

    if (!mounted) return;

    final refType = (item.loaiThamChieu ?? 'none').toLowerCase();
    final refId = item.maThamChieu;

    // 1. Điều hướng tới Chi tiết tài liệu (tai_lieu / document / binh_luan)
    if ((refType == 'tai_lieu' ||
            refType == 'document' ||
            refType == 'binh_luan') &&
        refId != null &&
        refId > 0) {
      // UC9.2 E1: Kiểm tra tài liệu còn tồn tại và không bị ẩn/xóa
      showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (_) => const Center(child: CircularProgressIndicator()),
      );

      bool available = false;
      String? checkError;
      try {
        available = await _service.checkDocumentAvailable(refId);
      } catch (e) {
        checkError = e.toString();
      }

      if (!mounted) return;
      Navigator.of(context).pop();

      if (checkError != null) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Lỗi kết nối khi mở tài liệu: $checkError')),
        );
        return;
      }

      if (!available) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Nội dung liên kết không tồn tại hoặc đã bị xóa'),
            backgroundColor: Colors.orange,
            behavior: SnackBarBehavior.floating,
          ),
        );
        return;
      }

      await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => DocumentDetailScreen(documentId: refId),
        ),
      );
      return;
    }

    // 2. Điều hướng tới Lịch sử Góp ý / Phản hồi
    if (refType == 'gop_y' || refType == 'feedback') {
      await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => const FeedbackScreen(initialTabIndex: 1),
        ),
      );
      return;
    }

    // 3. Báo cáo vi phạm (bao_cao / report) hoặc Thông báo hệ thống (system / he_thong / none)
    await _showNotificationDetailDialog(item,
        isReport: refType == 'bao_cao' || refType == 'report');
  }

  Future<void> _showNotificationDetailDialog(
    NotificationModel item, {
    required bool isReport,
  }) async {
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: [
            Icon(
              isReport ? Icons.shield_outlined : Icons.campaign_outlined,
              color:
                  isReport ? const Color(0xFFDC2626) : const Color(0xFF0D6EFD),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                item.tieuDe,
                style:
                    const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              _formatRelativeTime(item.ngayTao),
              style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
            ),
            const SizedBox(height: 12),
            Text(
              item.noiDung,
              style: const TextStyle(
                  fontSize: 14, height: 1.45, color: Color(0xFF1E293B)),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Đóng'),
          ),
        ],
      ),
    );
  }

  String _formatRelativeTime(DateTime dateTime) {
    final local = dateTime.toLocal();
    final diff = DateTime.now().difference(local);

    if (diff.inMinutes < 1) return 'Vừa xong';
    if (diff.inMinutes < 60) return '${diff.inMinutes} phút trước';
    if (diff.inHours < 24) return '${diff.inHours} giờ trước';
    if (diff.inDays == 1) return 'Hôm qua';
    if (diff.inDays < 7) return '${diff.inDays} ngày trước';

    final dd = local.day.toString().padLeft(2, '0');
    final mm = local.month.toString().padLeft(2, '0');
    return '$dd/$mm/${local.year}';
  }

  _NotificationStyle _styleFor(NotificationModel item) {
    final type = item.loaiThongBao.toLowerCase();
    final refType = (item.loaiThamChieu ?? 'none').toLowerCase();

    if (type == 'approved' || type == 'document_approved') {
      return const _NotificationStyle(
        tag: 'KIỂM DUYỆT TÀI LIỆU',
        icon: Icons.check_circle_outline,
        iconBg: Color(0xFFE0F2FE),
        iconColor: Color(0xFF0284C7),
        accentColor: Color(0xFF0284C7),
        badgeBg: Color(0xFFEFF6FF),
        actionLabel: 'Mở tài liệu',
      );
    }
    if (type == 'rejected' || type == 'document_rejected') {
      return const _NotificationStyle(
        tag: 'TỪ CHỐI DUYỆT',
        icon: Icons.cancel_outlined,
        iconBg: Color(0xFFFEE2E2),
        iconColor: Color(0xFFDC2626),
        accentColor: Color(0xFFDC2626),
        badgeBg: Color(0xFFFEF2F2),
        actionLabel: 'Xem chi tiết',
      );
    }
    if (type == 'reported_hidden') {
      return const _NotificationStyle(
        tag: 'CẢNH BÁO RÀ SOÁT',
        icon: Icons.shield_outlined,
        iconBg: Color(0xFFFEE2E2),
        iconColor: Color(0xFFDC2626),
        accentColor: Color(0xFFDC2626),
        badgeBg: Color(0xFFFEF2F2),
        actionLabel: 'Xem chi tiết cảnh báo',
      );
    }
    if (type == 'report_resolved') {
      return const _NotificationStyle(
        tag: 'KẾT QUẢ BÁO CÁO',
        icon: Icons.gavel_outlined,
        iconBg: Color(0xFFDCFCE7),
        iconColor: Color(0xFF15803D),
        accentColor: Color(0xFF15803D),
        badgeBg: Color(0xFFF0FDF4),
        actionLabel: 'Xem kết quả xử lý',
      );
    }
    if (type == 'new_rating') {
      return const _NotificationStyle(
        tag: 'ĐÁNH GIÁ MỚI',
        icon: Icons.star_outline_rounded,
        iconBg: Color(0xFFFEF3C7),
        iconColor: Color(0xFFB45309),
        accentColor: Color(0xFFD97706),
        badgeBg: Color(0xFFFFFBEB),
        actionLabel: 'Xem tài liệu',
      );
    }
    if (type == 'new_comment' || type == 'comment_reply') {
      return const _NotificationStyle(
        tag: 'TƯƠNG TÁC BÌNH LUẬN',
        icon: Icons.chat_bubble_outline_rounded,
        iconBg: Color(0xFFE0F2FE),
        iconColor: Color(0xFF0369A1),
        accentColor: Color(0xFF0284C7),
        badgeBg: Color(0xFFEFF6FF),
        actionLabel: 'Đến bình luận',
      );
    }
    if (type == 'feedback_reply' || refType == 'gop_y') {
      return const _NotificationStyle(
        tag: 'PHẢN HỒI GÓP Ý',
        icon: Icons.support_agent_outlined,
        iconBg: Color(0xFFCCFBF1),
        iconColor: Color(0xFF0F766E),
        accentColor: Color(0xFF0F766E),
        badgeBg: Color(0xFFF0FDFA),
        actionLabel: 'Xem phản hồi Admin',
      );
    }
    return _NotificationStyle(
      tag: 'THÔNG BÁO HỆ THỐNG',
      icon: Icons.campaign_outlined,
      iconBg: const Color(0xFFE2E8F0),
      iconColor: const Color(0xFF334155),
      accentColor: const Color(0xFF0D6EFD),
      badgeBg: const Color(0xFFF1F5F9),
      actionLabel:
          refType == 'tai_lieu' ? 'Mở tài liệu liên kết' : 'Xem chi tiết',
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        title: const Text(
          'Thông báo',
          style: TextStyle(fontWeight: FontWeight.bold),
        ),
        actions: [
          if (_unreadCount > 0)
            TextButton.icon(
              onPressed: _isMarkingAll ? null : _markAllAsRead,
              icon: _isMarkingAll
                  ? const SizedBox(
                      width: 14,
                      height: 14,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.done_all, size: 18),
              label: const Text(
                'Đọc tất cả',
                style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
              ),
            ),
        ],
      ),
      body: Column(
        children: [
          // Header tổng quan & bộ lọc
          Container(
            width: double.infinity,
            color: Colors.white,
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: [
                        const Text(
                          'Hộp thư thông báo',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                            color: Color(0xFF0F172A),
                          ),
                        ),
                        const SizedBox(width: 8),
                        if (_unreadCount > 0)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 3,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(0xFF0D6EFD),
                              borderRadius: BorderRadius.circular(14),
                            ),
                            child: Text(
                              '$_unreadCount chưa đọc',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                      ],
                    ),
                    Text(
                      '$_total mục',
                      style: const TextStyle(
                        fontSize: 12,
                        color: Color(0xFF64748B),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _buildFilterChip(
                        label: 'Tất cả',
                        icon: Icons.grid_view_rounded,
                        selected: _selectedFilter == 'all',
                        onTap: () => _onSelectFilter('all'),
                      ),
                      const SizedBox(width: 8),
                      _buildFilterChip(
                        label: 'Kiểm duyệt',
                        icon: Icons.verified_user_outlined,
                        selected: _selectedFilter == 'moderation',
                        onTap: () => _onSelectFilter('moderation'),
                      ),
                      const SizedBox(width: 8),
                      _buildFilterChip(
                        label: 'Tương tác',
                        icon: Icons.chat_bubble_outline_rounded,
                        selected: _selectedFilter == 'interaction',
                        onTap: () => _onSelectFilter('interaction'),
                      ),
                      const SizedBox(width: 8),
                      _buildFilterChip(
                        label: 'Hệ thống',
                        icon: Icons.campaign_outlined,
                        selected: _selectedFilter == 'system',
                        onTap: () => _onSelectFilter('system'),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const Divider(height: 1, color: Color(0xFFE2E8F0)),

          // Nội dung danh sách (RefreshIndicator + Load more + Empty / Error)
          Expanded(child: _buildListBody()),
        ],
      ),
    );
  }

  Widget _buildListBody() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    // UC9.1 E2: Mất kết nối mạng -> Thông báo lỗi + nút Thử lại
    if (_errorMessage != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.wifi_off_rounded,
                  size: 60, color: Colors.redAccent),
              const SizedBox(height: 14),
              const Text(
                'Không thể tải danh sách thông báo',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 6),
              Text(
                _errorMessage!,
                style: const TextStyle(fontSize: 13, color: Color(0xFF64748B)),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 18),
              FilledButton.icon(
                onPressed: () => _loadNotifications(reset: true),
                icon: const Icon(Icons.refresh),
                label: const Text('Thử lại'),
              ),
            ],
          ),
        ),
      );
    }

    // UC9.1 E1: Không có thông báo nào
    if (_items.isEmpty) {
      return RefreshIndicator(
        onRefresh: () => _loadNotifications(reset: true),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          children: [
            SizedBox(height: MediaQuery.of(context).size.height * 0.18),
            Icon(
              Icons.notifications_off_outlined,
              size: 72,
              color: Colors.grey.shade400,
            ),
            const SizedBox(height: 14),
            const Text(
              'Bạn chưa có thông báo nào',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: Color(0xFF334155),
              ),
            ),
            const SizedBox(height: 6),
            const Text(
              'Kéo xuống để làm mới khi có kết quả duyệt tài liệu hoặc bình luận mới.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 13, color: Color(0xFF64748B)),
            ),
          ],
        ),
      );
    }

    // UC9.1 A1 (Pull to refresh) + A2 (Load more)
    return RefreshIndicator(
      onRefresh: () => _loadNotifications(reset: true),
      child: ListView.separated(
        controller: _scrollController,
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        itemCount: _items.length + (_isLoadingMore || _hasMore ? 1 : 0),
        separatorBuilder: (context, index) => const SizedBox(height: 12),
        itemBuilder: (context, index) {
          if (index >= _items.length) {
            return Padding(
              padding: const EdgeInsets.symmetric(vertical: 16),
              child: Center(
                child: _isLoadingMore
                    ? const CircularProgressIndicator(strokeWidth: 2)
                    : TextButton(
                        onPressed: () => _loadNotifications(reset: false),
                        child: const Text('Tải thêm thông báo cũ hơn'),
                      ),
              ),
            );
          }
          return _buildNotificationCard(_items[index]);
        },
      ),
    );
  }

  Widget _buildFilterChip({
    required String label,
    required IconData icon,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: selected ? const Color(0xFF0A3A75) : const Color(0xFFF1F5F9),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: selected ? const Color(0xFF0A3A75) : const Color(0xFFE2E8F0),
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              size: 15,
              color: selected ? Colors.white : const Color(0xFF475569),
            ),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                color: selected ? Colors.white : const Color(0xFF1E293B),
                fontSize: 12,
                fontWeight: selected ? FontWeight.bold : FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildNotificationCard(NotificationModel item) {
    final isUnread = !item.daDoc;
    final style = _styleFor(item);

    return Material(
      color: isUnread ? const Color(0xFFF0F7FF) : Colors.white,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: () => _handleNotificationTap(item),
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color:
                  isUnread ? const Color(0xFF93C5FD) : const Color(0xFFE2E8F0),
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Container(
                        width: 42,
                        height: 42,
                        decoration: BoxDecoration(
                          color: style.iconBg,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        alignment: Alignment.center,
                        child:
                            Icon(style.icon, color: style.iconColor, size: 22),
                      ),
                      if (isUnread)
                        Positioned(
                          top: -2,
                          right: -2,
                          child: Container(
                            width: 10,
                            height: 10,
                            decoration: BoxDecoration(
                              color: style.accentColor,
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 2),
                            ),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Flexible(
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 3,
                                ),
                                decoration: BoxDecoration(
                                  color: style.badgeBg,
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: Text(
                                  style.tag,
                                  style: TextStyle(
                                    color: style.accentColor,
                                    fontSize: 10,
                                    fontWeight: FontWeight.bold,
                                    letterSpacing: 0.3,
                                  ),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              _formatRelativeTime(item.ngayTao),
                              style: const TextStyle(
                                color: Color(0xFF64748B),
                                fontSize: 11,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          item.tieuDe,
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight:
                                isUnread ? FontWeight.bold : FontWeight.w600,
                            color: const Color(0xFF0F172A),
                            height: 1.3,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              if (item.noiDung.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(
                  item.noiDung,
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Color(0xFF334155),
                    fontSize: 13,
                    height: 1.4,
                  ),
                ),
              ],
              const SizedBox(height: 10),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    isUnread ? 'Chưa đọc' : 'Đã đọc',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: isUnread
                          ? const Color(0xFF0D6EFD)
                          : const Color(0xFF94A3B8),
                    ),
                  ),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        style.actionLabel,
                        style: TextStyle(
                          color: style.accentColor,
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Icon(
                        Icons.arrow_forward_rounded,
                        size: 14,
                        color: style.accentColor,
                      ),
                    ],
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _NotificationStyle {
  final String tag;
  final IconData icon;
  final Color iconBg;
  final Color iconColor;
  final Color accentColor;
  final Color badgeBg;
  final String actionLabel;

  const _NotificationStyle({
    required this.tag,
    required this.icon,
    required this.iconBg,
    required this.iconColor,
    required this.accentColor,
    required this.badgeBg,
    required this.actionLabel,
  });
}
