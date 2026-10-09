import 'package:flutter/material.dart';

import '../../document/screens/document_detail_screen.dart';
import '../services/notification_service.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  final NotificationService _service = NotificationService();
  String _selectedFilter = 'all'; // all, moderation, interaction

  // Danh sách các thông báo mô phỏng chuẩn xác 100% theo Wireframe Quy trình 9
  final List<Map<String, dynamic>> _wireframeItems = [
    {
      'id': 1,
      'type': 'moderation',
      'tag': 'KIỂM DUYỆT • KHOA CNTT',
      'time': '5 phút trước',
      'title': 'Tài liệu của bạn đã được phê duyệt!',
      'content':
          'Giáo trình "Kiến trúc máy tính" đã công khai lên cộng đồng sinh viên Bách Khoa và gắn mã chuẩn tín chỉ.',
      'loai_tham_chieu': 'tai_lieu',
      'ma_tham_chieu': 1,
      'action_label': 'Mở giáo trình',
      'is_unread': true,
      'icon_type': 'approved',
    },
    {
      'id': 2,
      'type': 'interaction',
      'tag': 'TƯƠNG TÁC HỌC TẬP',
      'time': '32 phút trước',
      'title':
          'Trần Minh Khôi đã phản hồi bình luận của bạn trong tài liệu đề cương Giải tích 2.',
      'quote':
          '“Cậu cho mình hỏi trang 14 phần chuỗi Fourier này giảng viên có yêu cầu chứng minh bổ đề không nhỉ?...”',
      'loai_tham_chieu': 'binh_luan',
      'ma_tham_chieu': 1,
      'action_label': 'Đến bình luận',
      'is_unread': true,
      'icon_type': 'avatar',
      'avatar_text': 'MK',
    },
    {
      'id': 3,
      'type': 'moderation',
      'tag': 'CẢNH BÁO RÀ SOÁT',
      'time': '2 giờ trước',
      'title': 'Tài liệu tạm thời bị ẩn rà soát',
      'content':
          'Tài liệu của bạn tạm thời bị ẩn do có phản ánh bản quyền từ bộ môn Vật lý đại cương cần được hội đồng kiểm tra lại.',
      'loai_tham_chieu': 'bao_cao',
      'ma_tham_chieu': 2,
      'action_label': 'Xem chi tiết báo cáo',
      'is_unread': true,
      'icon_type': 'warning',
    },
    {
      'id': 4,
      'type': 'system',
      'tag': 'HỆ THỐNG TRUNG TÂM',
      'time': 'Hôm qua',
      'title': 'Nâng cấp máy chủ phục vụ ôn thi cuối kỳ',
      'content':
          'Ban Quản trị EduShare tiến hành mở rộng cụm Cloud Storage và máy chủ CDN phục vụ tuần lễ ôn thi cuối kỳ toàn trường ĐH Bách Khoa. Hệ thống vẫn duy trì đọc tài bình thường.',
      'loai_tham_chieu': 'he_thong',
      'ma_tham_chieu': null,
      'action_label': 'Đã xem',
      'is_unread': false,
      'icon_type': 'system',
    },
  ];

  void _handleDeepLink(Map<String, dynamic> item) {
    setState(() {
      item['is_unread'] = false;
    });

    final loaiThamChieu = item['loai_tham_chieu'];
    final maThamChieu = item['ma_tham_chieu'];

    if (loaiThamChieu == 'tai_lieu' || loaiThamChieu == 'binh_luan') {
      Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => DocumentDetailScreen(
            documentId: maThamChieu is int ? maThamChieu : 1,
          ),
        ),
      );
    } else {
      // Hiển thị hộp thoại chi tiết cho loại 'bao_cao' hoặc 'he_thong'
      showDialog(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(item['title']),
          content: Text(item['content'] ?? ''),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Đóng'),
            ),
          ],
        ),
      );
    }
  }

  void _markAllAsRead() {
    setState(() {
      for (var item in _wireframeItems) {
        item['is_unread'] = false;
      }
    });
    _service.markAllAsRead();
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Đã đánh dấu tất cả thông báo là đã đọc'),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    // Lọc theo tabs
    final filteredItems = _wireframeItems.where((item) {
      if (_selectedFilter == 'all') return true;
      if (_selectedFilter == 'moderation') return item['type'] == 'moderation';
      if (_selectedFilter == 'interaction') return item['type'] == 'interaction';
      return true;
    }).toList();

    final unreadCount = _wireframeItems.where((i) => i['is_unread'] == true).length;

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        title: const Row(
          children: [
            Icon(Icons.school, color: Colors.blue),
            SizedBox(width: 8),
            Text('Student Docs', style: TextStyle(fontWeight: FontWeight.bold)),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.notifications_none_rounded),
            onPressed: () {},
          ),
          Padding(
            padding: const EdgeInsets.only(right: 16, left: 4),
            child: CircleAvatar(
              radius: 16,
              backgroundColor: Colors.blue.shade100,
              child: const Icon(Icons.person, size: 20, color: Colors.blue),
            ),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // =================================================================
            // 1. TOP BANNER: QUY TRÌNH 9: THÔNG BÁO NỘI BỘ & DEEP-LINK
            // =================================================================
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF0A3A75), Color(0xFF0D47A1)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(16),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF0D47A1).withValues(alpha: 0.25),
                    blurRadius: 12,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.15),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(Icons.hub_outlined, color: Colors.white, size: 28),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: Colors.black.withValues(alpha: 0.25),
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: const Text(
                                'PIPELINE NODE #09',
                                style: TextStyle(
                                  color: Color(0xFFBAE6FD),
                                  fontSize: 10,
                                  fontWeight: FontWeight.bold,
                                  letterSpacing: 0.5,
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: const Color(0xFF10B981).withValues(alpha: 0.2),
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: const Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(Icons.circle, color: Color(0xFF10B981), size: 6),
                                  SizedBox(width: 4),
                                  Text(
                                    'Deep-link Active',
                                    style: TextStyle(
                                      color: Color(0xFF34D399),
                                      fontSize: 10,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        const Text(
                          'Quy trình 9: Thông báo nội bộ & Deep-link',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Hệ thống kích hoạt chuyển hướng ngữ cảnh tài liệu & kiểm duyệt tức thì.',
                          style: TextStyle(
                            color: Color(0xFFE2E8F0),
                            fontSize: 12,
                            height: 1.35,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            // =================================================================
            // 2. HEADER THÔNG BÁO & NÚT ĐÁNH DẤU TẤT CẢ ĐÃ ĐỌC
            // =================================================================
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    const Text(
                      'Thông\nbáo',
                      style: TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF0F172A),
                        height: 1.1,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                      decoration: BoxDecoration(
                        color: const Color(0xFF0D6EFD),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        '$unreadCount chưa\nđọc',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          height: 1.1,
                        ),
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ],
                ),
                TextButton.icon(
                  onPressed: _markAllAsRead,
                  icon: const Icon(Icons.done_all, color: Color(0xFF0D6EFD), size: 18),
                  label: const Text(
                    'Đánh dấu tất cả đã\nđọc',
                    style: TextStyle(
                      color: Color(0xFF0D6EFD),
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      height: 1.15,
                    ),
                    textAlign: TextAlign.right,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),

            // =================================================================
            // 3. HÀNG FILTER PILLS (Tất cả, Kiểm duyệt, Tương tác)
            // =================================================================
            Row(
              children: [
                _buildFilterChip(
                  label: 'Tất cả 4',
                  icon: Icons.grid_view_rounded,
                  selected: _selectedFilter == 'all',
                  onTap: () => setState(() => _selectedFilter = 'all'),
                ),
                const SizedBox(width: 8),
                _buildFilterChip(
                  label: 'Kiểm duyệt',
                  icon: Icons.verified_user_outlined,
                  selected: _selectedFilter == 'moderation',
                  hasDot: true,
                  onTap: () => setState(() => _selectedFilter = 'moderation'),
                ),
                const SizedBox(width: 8),
                _buildFilterChip(
                  label: 'Tương tác',
                  icon: Icons.chat_bubble_outline_rounded,
                  selected: _selectedFilter == 'interaction',
                  hasDot: true,
                  onTap: () => setState(() => _selectedFilter = 'interaction'),
                ),
              ],
            ),
            const SizedBox(height: 18),

            // =================================================================
            // 4. DANH SÁCH CARDS THÔNG BÁO THEO ĐÚNG WIREFRAME
            // =================================================================
            ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: filteredItems.length,
              separatorBuilder: (_, __) => const SizedBox(height: 16),
              itemBuilder: (context, index) {
                final item = filteredItems[index];
                return _buildNotificationCard(item);
              },
            ),
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }

  Widget _buildFilterChip({
    required String label,
    required IconData icon,
    required bool selected,
    bool hasDot = false,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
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
            if (hasDot) ...[
              const SizedBox(width: 5),
              Container(
                width: 6,
                height: 6,
                decoration: BoxDecoration(
                  color: selected ? Colors.white : const Color(0xFF0D6EFD),
                  shape: BoxShape.circle,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildNotificationCard(Map<String, dynamic> item) {
    final isUnread = item['is_unread'] == true;
    final iconType = item['icon_type'];

    // Màu sắc theo loại
    Color iconBgColor = const Color(0xFFEFF6FF);
    Widget iconWidget = const Icon(Icons.check, color: Color(0xFF0D6EFD));
    Color deepLinkBg = const Color(0xFFF1F5F9);
    Color deepLinkText = const Color(0xFF0D6EFD);

    if (iconType == 'approved') {
      iconBgColor = const Color(0xFFE0F2FE);
      iconWidget = const Icon(Icons.check_circle_outline, color: Color(0xFF0284C7), size: 24);
      deepLinkBg = const Color(0xFFEFF6FF);
      deepLinkText = const Color(0xFF0284C7);
    } else if (iconType == 'avatar') {
      iconBgColor = const Color(0xFF38BDF8);
      iconWidget = Text(
        item['avatar_text'] ?? 'MK',
        style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13),
      );
      deepLinkBg = const Color(0xFFEFF6FF);
      deepLinkText = const Color(0xFF0284C7);
    } else if (iconType == 'warning') {
      iconBgColor = const Color(0xFFFEE2E2);
      iconWidget = const Icon(Icons.shield_outlined, color: Color(0xFFDC2626), size: 24);
      deepLinkBg = const Color(0xFFFEF2F2);
      deepLinkText = const Color(0xFFDC2626);
    } else if (iconType == 'system') {
      iconBgColor = const Color(0xFFE2E8F0);
      iconWidget = const Icon(Icons.dns_outlined, color: Color(0xFF475569), size: 24);
      deepLinkBg = const Color(0xFFF1F5F9);
      deepLinkText = const Color(0xFF64748B);
    }

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header card: Icon + Tag + Time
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
                      color: iconBgColor,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    alignment: Alignment.center,
                    child: iconWidget,
                  ),
                  if (isUnread)
                    Positioned(
                      top: -2,
                      right: -2,
                      child: Container(
                        width: 10,
                        height: 10,
                        decoration: BoxDecoration(
                          color: iconType == 'warning' ? const Color(0xFFDC2626) : const Color(0xFF0284C7),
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
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: iconType == 'warning'
                                ? const Color(0xFFFEE2E2)
                                : const Color(0xFFF1F5F9),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            item['tag'],
                            style: TextStyle(
                              color: iconType == 'warning'
                                  ? const Color(0xFFDC2626)
                                  : const Color(0xFF0369A1),
                              fontSize: 10,
                              fontWeight: FontWeight.bold,
                              letterSpacing: 0.4,
                            ),
                          ),
                        ),
                        Text(
                          item['time'],
                          style: const TextStyle(
                            color: Color(0xFF64748B),
                            fontSize: 11,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      item['title'],
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.bold,
                        color: iconType == 'warning' ? const Color(0xFFDC2626) : const Color(0xFF0F172A),
                        height: 1.3,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),

          // Nội dung text
          if (item['content'] != null) ...[
            const SizedBox(height: 8),
            Text(
              item['content'],
              style: const TextStyle(
                color: Color(0xFF334155),
                fontSize: 13,
                height: 1.4,
              ),
            ),
          ],

          // Quote box (trích dẫn bình luận nếu có)
          if (item['quote'] != null) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(10),
                border: const Border(
                  left: BorderSide(color: Color(0xFF0284C7), width: 3),
                ),
              ),
              child: Text(
                item['quote'],
                style: const TextStyle(
                  color: Color(0xFF475569),
                  fontSize: 12,
                  fontStyle: FontStyle.italic,
                  height: 1.35,
                ),
              ),
            ),
          ],
          const SizedBox(height: 12),

          // ===================================================================
          // NÚT DEEP-LINK THEO ĐÚNG WIREFRAME
          // ===================================================================
          InkWell(
            onTap: () => _handleDeepLink(item),
            borderRadius: BorderRadius.circular(10),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: deepLinkBg,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: deepLinkText.withValues(alpha: 0.2)),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      Icon(
                        iconType == 'warning'
                            ? Icons.shield_outlined
                            : iconType == 'avatar'
                                ? Icons.reply_rounded
                                : Icons.link_rounded,
                        size: 15,
                        color: deepLinkText,
                      ),
                      const SizedBox(width: 6),
                      Text(
                        "loai_tham_chieu = '${item['loai_tham_chieu']}'",
                        style: TextStyle(
                          color: const Color(0xFF64748B),
                          fontSize: 11,
                          fontFamily: 'monospace',
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                  Row(
                    children: [
                      Text(
                        item['action_label'],
                        style: TextStyle(
                          color: deepLinkText,
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(width: 4),
                      if (item['action_label'] != 'Đã xem')
                        Icon(Icons.arrow_forward_rounded, size: 14, color: deepLinkText),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}