import 'dart:io';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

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

  String? _avatarUrl;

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
        _avatarUrl = user['link_anh_dai_dien']?.toString();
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

      _showMessage('Đã lưu hồ sơ');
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
        _avatarUrl = user['link_anh_dai_dien']?.toString();
      });

      _showMessage('Đã cập nhật ảnh đại diện');
    } catch (e) {
      _showMessage(e.toString());
    }
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message.replaceFirst('Exception: ', ''))),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
    }

    final email = FirebaseAuth.instance.currentUser?.email ?? '';

    return Scaffold(
      appBar: AppBar(title: const Text('Hồ sơ cá nhân')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Form(
          key: _formKey,
          child: Column(
            children: [
              GestureDetector(
                onTap: _pickAvatar,
                child: CircleAvatar(
                  radius: 48,
                  backgroundImage: _avatarUrl != null
                      ? NetworkImage(_avatarUrl!)
                      : null,
                  child: _avatarUrl == null
                      ? const Icon(Icons.person, size: 48)
                      : null,
                ),
              ),
              const SizedBox(height: 8),
              TextButton(
                onPressed: _pickAvatar,
                child: const Text('Đổi ảnh đại diện'),
              ),
              const SizedBox(height: 16),

              TextFormField(
                initialValue: email,
                readOnly: true,
                decoration: const InputDecoration(
                  labelText: 'Email',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 16),

              TextFormField(
                controller: _nameController,
                decoration: const InputDecoration(
                  labelText: 'Họ tên',
                  border: OutlineInputBorder(),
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
                ),
              ),
              const SizedBox(height: 8),

              SwitchListTile(
                title: const Text('Mặc định ẩn danh'),
                value: _anonymous,
                onChanged: (value) {
                  setState(() => _anonymous = value);
                },
              ),

              const SizedBox(height: 16),

              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: _saving ? null : _saveProfile,
                  child: Text(_saving ? 'Đang lưu...' : 'Lưu hồ sơ'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}