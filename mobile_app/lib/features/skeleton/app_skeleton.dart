import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../auth/screens/home_screen.dart';
import '../document/screens/offline_documents_screen.dart';
import '../document/screens/upload_document_screen.dart';
import '../notifications/screens/notifications_screen.dart';
import '../notifications/services/notification_service.dart';
import '../profile/screens/profile_screen.dart';
import '../social/screens/search_screen.dart';

class AppSkeleton extends StatefulWidget {
  final int initialTabIndex;

  const AppSkeleton({
    super.key,
    this.initialTabIndex = 0,
  });

  @override
  State<AppSkeleton> createState() => _AppSkeletonState();
}

class _AppSkeletonState extends State<AppSkeleton> {
  late int _currentIndex;
  final NotificationService _notifService = NotificationService();

  late final List<Widget> _screens;

  @override
  void initState() {
    super.initState();
    _currentIndex = widget.initialTabIndex;
    _screens = [
      const HomeScreen(),
      const SearchScreen(),
      const UploadDocumentScreen(),
      const OfflineDocumentsScreen(),
      const ProfileScreen(),
    ];

    _notifService.getUnreadCount();
  }

  void _onTabTapped(int index) {
    setState(() {
      _currentIndex = index;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      // Drawer Menu bên hông
      drawer: Drawer(
        child: ListView(
          padding: EdgeInsets.zero,
          children: [
            UserAccountsDrawerHeader(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  colors: [Color(0xFF0A3A75), Color(0xFF0D6EFD)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
              ),
              currentAccountPicture: Container(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: const Icon(Icons.menu_book_rounded, size: 40, color: Color(0xFF0D6EFD)),
              ),
              accountName: Text(
                FirebaseAuth.instance.currentUser?.displayName?.isNotEmpty == true
                    ? FirebaseAuth.instance.currentUser!.displayName!
                    : 'EduShare - Student Docs',
                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
              ),
              accountEmail: Text(
                FirebaseAuth.instance.currentUser?.email ?? '',
                style: const TextStyle(fontSize: 12, color: Colors.white70),
              ),
            ),
            ListTile(
              leading: const Icon(Icons.school_outlined),
              title: const Text('Trang chủ'),
              selected: _currentIndex == 0,
              onTap: () {
                Navigator.pop(context);
                setState(() => _currentIndex = 0);
              },
            ),
            ListTile(
              leading: const Icon(Icons.search),
              title: const Text('Tìm kiếm tài liệu'),
              selected: _currentIndex == 1,
              onTap: () {
                Navigator.pop(context);
                setState(() => _currentIndex = 1);
              },
            ),
            ListTile(
              leading: const Icon(Icons.add_circle_outline, color: Color(0xFF0D6EFD)),
              title: const Text('Đăng tải tài liệu mới'),
              selected: _currentIndex == 2,
              onTap: () {
                Navigator.pop(context);
                setState(() => _currentIndex = 2);
              },
            ),
            ListTile(
              leading: const Icon(Icons.download_for_offline_outlined),
              title: const Text('Tài liệu đã tải (Offline)'),
              selected: _currentIndex == 3,
              onTap: () {
                Navigator.pop(context);
                setState(() => _currentIndex = 3);
              },
            ),
            ListTile(
              leading: const Icon(Icons.person_outline),
              title: const Text('Hồ sơ sinh viên'),
              selected: _currentIndex == 4,
              onTap: () {
                Navigator.pop(context);
                setState(() => _currentIndex = 4);
              },
            ),
            const Divider(),
            ValueListenableBuilder<int>(
              valueListenable: _notifService.unreadCountNotifier,
              builder: (context, unreadCount, _) => ListTile(
                leading: const Icon(Icons.notifications_active_outlined, color: Color(0xFF0284C7)),
                title: const Text('Thông báo'),
                trailing: unreadCount > 0
                    ? Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(
                          color: Colors.red,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          '$unreadCount',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 11,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      )
                    : null,
                onTap: () async {
                  Navigator.pop(context);
                  await Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const NotificationsScreen()),
                  );
                  _notifService.getUnreadCount();
                },
              ),
            ),
            ListTile(
              leading: const Icon(Icons.rate_review_outlined, color: Colors.teal),
              title: const Text('Góp ý & Phản hồi'),
              onTap: () {
                Navigator.pop(context);
                Navigator.pushNamed(context, '/feedback');
              },
            ),
            ListTile(
              leading: const Icon(Icons.settings_outlined),
              title: const Text('Cài đặt hệ thống'),
              onTap: () {
                Navigator.pop(context);
                Navigator.pushNamed(context, '/settings');
              },
            ),
          ],
        ),
      ),

      // Thân màn hình tương ứng
      body: IndexedStack(
        index: _currentIndex,
        children: _screens,
      ),

      // =======================================================================
      // BOTTOM NAVIGATION BAR ĐỒNG BỘ 100% THEO WIREFRAME (5 NÚT VỚI NÚT + Ở GIỮA)
      // =======================================================================
      bottomNavigationBar: Container(
        height: 68,
        decoration: BoxDecoration(
          color: Colors.white,
          border: const Border(
            top: BorderSide(color: Color(0xFFE2E8F0), width: 1),
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.04),
              blurRadius: 10,
              offset: const Offset(0, -3),
            ),
          ],
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceAround,
          children: [
            // 1. Trang chủ
            _buildNavItem(
              index: 0,
              icon: Icons.school_outlined,
              activeIcon: Icons.school,
              label: 'Trang chủ',
            ),

            // 2. Tìm kiếm
            _buildNavItem(
              index: 1,
              icon: Icons.search,
              activeIcon: Icons.search,
              label: 'Tìm kiếm',
            ),

            // 3. NÚT GIỮA TO TRÒN NỔI BẬT: TẢI LÊN
            GestureDetector(
              onTap: () => _onTabTapped(2),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [Color(0xFF0D6EFD), Color(0xFF0B5ED7)],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                      shape: BoxShape.circle,
                      boxShadow: [
                        BoxShadow(
                          color: const Color(0xFF0D6EFD).withValues(alpha: 0.4),
                          blurRadius: 8,
                          offset: const Offset(0, 3),
                        ),
                      ],
                    ),
                    child: const Icon(Icons.add, color: Colors.white, size: 26),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'Tải lên',
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: _currentIndex == 2 ? FontWeight.bold : FontWeight.w500,
                      color: _currentIndex == 2 ? const Color(0xFF0D6EFD) : const Color(0xFF64748B),
                    ),
                  ),
                ],
              ),
            ),

            // 4. Đã tải
            _buildNavItem(
              index: 3,
              icon: Icons.download_for_offline_outlined,
              activeIcon: Icons.download_for_offline,
              label: 'Đã tải',
            ),

            // 5. Hồ sơ
            _buildNavItem(
              index: 4,
              icon: Icons.account_circle_outlined,
              activeIcon: Icons.account_circle,
              label: 'Hồ sơ',
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildNavItem({
    required int index,
    required IconData icon,
    required IconData activeIcon,
    required String label,
  }) {
    final isSelected = _currentIndex == index;
    final color = isSelected ? const Color(0xFF0D6EFD) : const Color(0xFF64748B);

    return InkWell(
      onTap: () => _onTabTapped(index),
      borderRadius: BorderRadius.circular(12),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(isSelected ? activeIcon : icon, color: color, size: 22),
            const SizedBox(height: 3),
            Text(
              label,
              style: TextStyle(
                fontSize: 10,
                color: color,
                fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }
}