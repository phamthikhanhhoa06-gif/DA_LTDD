import 'dart:io';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../../core/app_config.dart';
import '../../auth/services/auth_api.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _yearController = TextEditingController();

  final _authApi = AuthApi();
  final _picker = ImagePicker();

  bool _loading = true;
  bool _saving = false;
  bool _anonymous = false;

  String? _avatarPath;
  int _docCount = 0;
  int _downloadCount = 0;
  String _schoolName = 'Đại học Công Thương TP.HCM (HUIT)';

  @override
  void initState() {
    super.initState();
    _loadProfile();
  }

  @override
  void dispose() {
    _nameController.dispose();
    _yearController.dispose();
    super.dispose();
  }

  Future<String> _token() async {
    final user = FirebaseAuth.instance.currentUser;

    if (user == null) {
      throw Exception('Bạn chưa đăng nhập');
    }

    final token = await user.getIdToken(true);

    if (token == null) {
      throw Exception('Không lấy được token');
    }

    return token;
  }

  Future<void> _loadProfile() async {
    try {
      final token = await _token();
      final data = await _authApi.getProfile(token);
      final user = data['user'] as Map<String, dynamic>;

      _nameController.text = user['ho_ten']?.toString() ?? '';
      _yearController.text = user['nam_hoc']?.toString() ?? '';

      setState(() {
        _anonymous = user['mac_dinh_an_danh'] == true ||
            user['mac_dinh_an_danh'] == 1;
        _avatarPath = user['link_anh_dai_dien']?.toString();
        _docCount = user['so_tai_lieu'] ?? 0;
        _downloadCount = user['so_luot_tai'] ?? 0;
        if (user['ten_truong'] != null && user['ten_truong'].toString().isNotEmpty) {
          _schoolName = user['ten_truong'].toString();
        }
        _loading = false;
      });
    } catch (e) {
      setState(() => _loading = false);
      _showMessage(e.toString());
    }
  }

  Future<void> _saveProfile() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _saving = true);

    try {
      final token = await _token();

      await _authApi.updateProfile(
        token: token,
        hoTen: _nameController.text.trim(),
        namHoc: _yearController.text.trim(),
        macDinhAnDanh: _anonymous,
      );

      _showMessage('Đã lưu hồ sơ thành công');
    } catch (e) {
      _showMessage(e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _pickAvatar() async {
    final picked = await _picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: 85,
    );

    if (picked == null) return;

    final file = File(picked.path);
    final size = await file.length();

    if (size > 5 * 1024 * 1024) {
      _showMessage('Ảnh không được vượt quá 5MB');
      return;
    }

    try {
      final token = await _token();

      final data = await _authApi.uploadAvatar(
        token: token,
        file: file,
      );

      final user = data['user'] as Map<String, dynamic>;

      setState(() {
        _avatarPath = user['link_anh_dai_dien']?.toString();
      });

      debugPrint('Avatar path from backend: $_avatarPath');
      debugPrint('Avatar full URL: ${AppConfig.resolveFileUrl(_avatarPath)}');

      _showMessage('Đã cập nhật ảnh đại diện');
    } catch (e) {
      _showMessage(e.toString());
    }
  }

  void _showMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message.replaceFirst('Exception: ', ''))),
    );
  }

  Widget _buildAvatar() {
    final avatarUrl = AppConfig.resolveFileUrl(_avatarPath);
    return Stack(
      children: [
        GestureDetector(
          onTap: _pickAvatar,
          child: ClipOval(
            child: Container(
              width: 96,
              height: 96,
              color: Colors.blue.shade100,
              child: avatarUrl.isEmpty
                  ? const Icon(
                      Icons.person,
                      size: 54,
                      color: Colors.blue,
                    )
                  : Image.network(
                      avatarUrl,
                      key: ValueKey(avatarUrl),
                      width: 96,
                      height: 96,
                      fit: BoxFit.cover,
                      errorBuilder: (context, error, stackTrace) {
                        debugPrint('Avatar load error: $error');
                        debugPrint('Avatar URL: $avatarUrl');
                        return const Icon(
                          Icons.person,
                          size: 54,
                          color: Colors.blue,
                        );
                      },
                    ),
            ),
          ),
        ),
        Positioned(
          right: 0,
          bottom: 0,
          child: Material(
            color: Theme.of(context).colorScheme.primary,
            shape: const CircleBorder(),
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: _pickAvatar,
              child: const Padding(
                padding: EdgeInsets.all(6),
                child: Icon(
                  Icons.camera_alt,
                  size: 16,
                  color: Colors.white,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
    }

    final firebaseUser = FirebaseAuth.instance.currentUser;
    final email = firebaseUser?.email ?? 'sinhvien@huit.edu.vn';
    final isEmailVerified = firebaseUser?.emailVerified ?? false;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Hồ sơ cá nhân'),
        actions: [
          IconButton(
            tooltip: 'Cài đặt',
            icon: const Icon(Icons.settings),
            onPressed: () => Navigator.pushNamed(context, '/settings'),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Form(
          key: _formKey,
          child: Column(
            children: [
              // 1. Header Card - Avatar & Email Status
              Center(
                child: Column(
                  children: [
                    _buildAvatar(),
                    const SizedBox(height: 8),
                    TextButton(
                      onPressed: _pickAvatar,
                      child: const Text('Đổi ảnh đại diện'),
                    ),
                    Text(
                      _nameController.text.isNotEmpty
                          ? _nameController.text
                          : 'Sinh viên Student Docs',
                      style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      email,
                      style: TextStyle(color: Colors.grey[600], fontSize: 14),
                    ),
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: isEmailVerified ? Colors.green.shade50 : Colors.orange.shade50,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: isEmailVerified ? Colors.green.shade300 : Colors.orange.shade300,
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            isEmailVerified ? Icons.verified : Icons.warning_amber_rounded,
                            size: 14,
                            color: isEmailVerified ? Colors.green : Colors.orange,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            isEmailVerified ? 'Đã xác thực email EDU' : 'Chưa xác thực email',
                            style: TextStyle(
                              color: isEmailVerified ? Colors.green : Colors.orange.shade900,
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),

              // 2. Thống kê nhanh
              Row(
                children: [
                  Expanded(
                    child: Card(
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          children: [
                            const Text('Tài liệu đã đăng', style: TextStyle(fontSize: 12, color: Colors.grey)),
                            const SizedBox(height: 4),
                            Text(
                              '$_docCount',
                              style: TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.bold,
                                color: Theme.of(context).primaryColor,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  Expanded(
                    child: Card(
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          children: [
                            const Text('Lượt tải về', style: TextStyle(fontSize: 12, color: Colors.grey)),
                            const SizedBox(height: 4),
                            Text(
                              '$_downloadCount',
                              style: TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.bold,
                                color: Colors.orange.shade800,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // 3. Form chỉnh sửa thông tin
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Chỉnh sửa thông tin cá nhân',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                      ),
                      const SizedBox(height: 16),
                      TextFormField(
                        controller: _nameController,
                        decoration: const InputDecoration(
                          labelText: 'Họ tên',
                          border: OutlineInputBorder(),
                          prefixIcon: Icon(Icons.person_outline),
                        ),
                        validator: (value) {
                          if (value == null || value.trim().isEmpty) {
                            return 'Vui lòng nhập họ tên';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: 16),
                      TextFormField(
                        controller: _yearController,
                        decoration: const InputDecoration(
                          labelText: 'Năm học',
                          hintText: 'Ví dụ: K15',
                          border: OutlineInputBorder(),
                          prefixIcon: Icon(Icons.school_outlined),
                        ),
                      ),
                      const SizedBox(height: 8),
                      SwitchListTile(
                        contentPadding: EdgeInsets.zero,
                        title: const Text('Mặc định ẩn danh khi đăng bài'),
                        value: _anonymous,
                        onChanged: (value) {
                          setState(() => _anonymous = value);
                        },
                      ),
                      const SizedBox(height: 12),
                      SizedBox(
                        width: double.infinity,
                        child: FilledButton(
                          onPressed: _saving ? null : _saveProfile,
                          child: Text(_saving ? 'Đang lưu...' : 'Lưu thay đổi'),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),

              // 4. Danh sách tùy chọn & điều hướng
              Card(
                child: Column(
                  children: [
                    ListTile(
                      leading: const Icon(Icons.school, color: Colors.blue),
                      title: const Text('Trường đại học'),
                      subtitle: Text(_schoolName),
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.folder_shared, color: Colors.purple),
                      title: const Text('Tài liệu của tôi'),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: () => Navigator.pushNamed(context, '/my-documents'),
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.feedback, color: Colors.teal),
                      title: const Text('Góp ý & Báo lỗi ứng dụng'),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: () => Navigator.pushNamed(context, '/feedback'),
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.login, color: Colors.orange),
                      title: const Text('Màn hình Đăng nhập / Đăng ký (Test Auth)'),
                      subtitle: const Text('Chuyển sang màn hình xác thực tài khoản'),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: () => Navigator.pushNamed(context, '/login'),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}