import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  // Controller cho Đổi mật khẩu
  final _newPasswordController = TextEditingController();
  final _confirmController = TextEditingController();

  // State cấu hình hệ thống
  bool _receiveNotifications = true;
  bool _autoDownloadWifi = true;
  bool _darkMode = false;
  bool _loadingPassword = false;

  @override
  void dispose() {
    _newPasswordController.dispose();
    _confirmController.dispose();
    super.dispose();
  }

  // Hàm xử lý đổi mật khẩu
  Future<void> _changePassword() async {
    final password = _newPasswordController.text;
    final confirm = _confirmController.text;

    if (password.length < 6) {
      _showMessage('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }

    if (password != confirm) {
      _showMessage('Mật khẩu nhập lại không khớp');
      return;
    }

    setState(() => _loadingPassword = true);

    try {
      final user = FirebaseAuth.instance.currentUser;

      if (user == null) {
        throw Exception('Bạn chưa đăng nhập');
      }

      await user.updatePassword(password);

      _newPasswordController.clear();
      _confirmController.clear();

      _showMessage('Đổi mật khẩu thành công!');
    } on FirebaseAuthException catch (e) {
      if (e.code == 'requires-recent-login') {
        _showMessage(
          'Phiên đăng nhập đã cũ. Vui lòng đăng xuất và đăng nhập lại.',
        );
      } else {
        _showMessage(e.message ?? 'Không đổi được mật khẩu');
      }
    } catch (e) {
      _showMessage(e.toString());
    } finally {
      if (mounted) setState(() => _loadingPassword = false);
    }
  }

  // Hàm xử lý đăng xuất
  Future<void> _logout() async {
    await FirebaseAuth.instance.signOut();

    if (!mounted) return;

    Navigator.pushNamedAndRemoveUntil(
      context,
      '/login',
      (_) => false,
    );
  }

  void _showMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message.replaceFirst('Exception: ', ''))),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Cài đặt hệ thống'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // ================= 1. BẢO MẬT & MẬT KHẨU =================
          const Text(
            'BẢO MẬT & MẬT KHẨU',
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.bold,
              color: Colors.grey,
            ),
          ),
          const SizedBox(height: 8),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Đổi mật khẩu tài khoản',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _newPasswordController,
                    obscureText: true,
                    decoration: const InputDecoration(
                      labelText: 'Mật khẩu mới',
                      border: OutlineInputBorder(),
                      prefixIcon: Icon(Icons.lock_outline),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _confirmController,
                    obscureText: true,
                    decoration: const InputDecoration(
                      labelText: 'Nhập lại mật khẩu mới',
                      border: OutlineInputBorder(),
                      prefixIcon: Icon(Icons.lock_reset),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 14),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: _loadingPassword ? null : _changePassword,
                      child: Text(_loadingPassword ? 'Đang xử lý...' : 'Cập nhật mật khẩu'),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),

          // ================= 2. THÔNG BÁO & DỮ LIỆU =================
          const Text(
            'THÔNG BÁO & DỮ LIỆU',
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.bold,
              color: Colors.grey,
            ),
          ),
          const SizedBox(height: 8),
          Card(
            child: Column(
              children: [
                SwitchListTile(
                  secondary: const Icon(Icons.notifications_active, color: Colors.blue),
                  title: const Text('Nhận thông báo in-app'),
                  subtitle: const Text('Thông báo duyệt bài, bình luận, cảnh báo'),
                  value: _receiveNotifications,
                  onChanged: (val) => setState(() => _receiveNotifications = val),
                ),
                const Divider(height: 1),
                SwitchListTile(
                  secondary: const Icon(Icons.wifi, color: Colors.green),
                  title: const Text('Chỉ tải tài liệu khi có Wi-Fi'),
                  subtitle: const Text('Tiết kiệm dung lượng dữ liệu di động'),
                  value: _autoDownloadWifi,
                  onChanged: (val) => setState(() => _autoDownloadWifi = val),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),

          // ================= 3. GIAO DIỆN & BỘ NHỚ =================
          const Text(
            'GIAO DIỆN & BỘ NHỚ',
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.bold,
              color: Colors.grey,
            ),
          ),
          const SizedBox(height: 8),
          Card(
            child: Column(
              children: [
                SwitchListTile(
                  secondary: const Icon(Icons.dark_mode, color: Colors.purple),
                  title: const Text('Chế độ tối (Dark mode)'),
                  subtitle: const Text('Bật giao diện nền tối'),
                  value: _darkMode,
                  onChanged: (val) => setState(() => _darkMode = val),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.cleaning_services, color: Colors.orange),
                  title: const Text('Xóa bộ nhớ đệm (Cache)'),
                  subtitle: const Text('Giải phóng dung lượng tài liệu tạm'),
                  onTap: () {
                    _showMessage('Đã dọn dẹp bộ nhớ đệm thành công!');
                  },
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),

          // ================= 4. THÔNG TIN ỨNG DỤNG =================
          const Text(
            'THÔNG TIN ỨNG DỤNG',
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.bold,
              color: Colors.grey,
            ),
          ),
          const SizedBox(height: 8),
          Card(
            child: Column(
              children: [
                const ListTile(
                  leading: Icon(Icons.info_outline, color: Colors.blue),
                  title: Text('Phiên bản ứng dụng'),
                  trailing: Text('v1.0.0 (Beta)', style: TextStyle(color: Colors.grey)),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.privacy_tip_outlined, color: Colors.teal),
                  title: const Text('Chính sách bảo mật'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () {
                    _showMessage('Đang mở chính sách bảo mật...');
                  },
                ),
              ],
            ),
          ),
          const SizedBox(height: 28),

          // ================= 5. NÚT ĐĂNG XUẤT =================
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              foregroundColor: Colors.red,
              side: const BorderSide(color: Colors.red),
              padding: const EdgeInsets.symmetric(vertical: 12),
            ),
            onPressed: _logout,
            icon: const Icon(Icons.logout),
            label: const Text('Đăng xuất khỏi ứng dụng'),
          ),
          const SizedBox(height: 20),
        ],
      ),
    );
  }
}