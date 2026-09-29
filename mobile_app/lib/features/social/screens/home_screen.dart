import 'package:flutter/material.dart';
import 'search_screen.dart';

/// Màn hình Home - điểm vào chính sau khi đăng nhập.
/// TODO: sau khi D làm xong Navigation Bar/Drawer Menu chung của app,
/// import và gắn HomeScreen này làm 1 tab trong đó thay vì dùng độc lập.
class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Trang chủ')),
      body: Center(
        child: ElevatedButton.icon(
          icon: const Icon(Icons.search),
          label: const Text('Tìm kiếm tài liệu'),
          onPressed: () {
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const SearchScreen()),
            );
          },
        ),
      ),
    );
  }
}
