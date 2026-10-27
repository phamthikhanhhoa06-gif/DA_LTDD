import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../models/school.dart';
import '../services/auth_api.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();

  final _hoTenCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();

  final _authApi = AuthApi();

  List<School> _schools = [];
  School? _selectedSchool;

  bool _loading = false;
  bool _loadingSchools = true;
  bool _obscure = true;

  @override
  void initState() {
    super.initState();
    _loadSchools();
  }

  @override
  void dispose() {
    _hoTenCtrl.dispose();
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadSchools() async {
    try {
      final schools = await _authApi.fetchSchools();

      if (!mounted) return;

      setState(() {
        _schools = schools;
        _selectedSchool = schools.isNotEmpty ? schools.first : null;
        _loadingSchools = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _loadingSchools = false);
      _showError(e.toString().replaceFirst('Exception: ', ''));
    }
  }

  bool _emailMatchesDomain(String email, String domain) {
    final normalizedEmail = email.trim().toLowerCase();
    final normalizedDomain = domain.trim().toLowerCase().replaceFirst('@', '');

    if (!normalizedEmail.contains('@')) return false;

    final emailDomain = normalizedEmail.split('@').last;

    return emailDomain == normalizedDomain ||
        emailDomain.endsWith('.$normalizedDomain');
  }

  Future<void> _register() async {
    if (!_formKey.currentState!.validate()) return;

    final school = _selectedSchool;

    if (school == null) {
      _showError('Vui lòng chọn trường');
      return;
    }

    FocusScope.of(context).unfocus();

    final email = _emailCtrl.text.trim().toLowerCase();
    final password = _passwordCtrl.text;

    if (!_emailMatchesDomain(email, school.mienEmailEdu)) {
      _showError('Email phải thuộc miền ${school.mienEmailEdu}');
      return;
    }

    setState(() => _loading = true);

    try {
      // 1. Backend kiểm tra miền email EDU + Firebase Admin SDK tạo user
      await _authApi.register(
        email: email,
        password: password,
        maTruong: school.maTruong,
        hoTen: _hoTenCtrl.text.trim(),
      );

      // 2. Backend đã tạo Firebase user → Flutter signIn để lấy currentUser
      final credential = await FirebaseAuth.instance.signInWithEmailAndPassword(
        email: email,
        password: password,
      );

      // 3. Gửi verification email bằng Firebase Client SDK
      await credential.user?.sendEmailVerification();

      if (!mounted) return;
      Navigator.pushReplacementNamed(context, '/verify-email', arguments: true);
    } on FirebaseAuthException catch (e) {
      _showError(e.message ?? 'Lỗi Firebase');
    } catch (e) {
      _showError(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  void _showError(String message) {
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  @override
  Widget build(BuildContext context) {
    final selectedDomain = _selectedSchool?.mienEmailEdu;

    return Scaffold(
      appBar: AppBar(title: const Text('Đăng ký tài khoản')),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: _loadingSchools
                ? const Center(child: CircularProgressIndicator())
                : Form(
                    key: _formKey,
                    child: Column(
                      children: [
                        Container(
                          width: 88,
                          height: 88,
                          decoration: BoxDecoration(
                            color: Colors.blue.shade50,
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(
                            Icons.school_rounded,
                            size: 48,
                            color: Colors.blue,
                          ),
                        ),
                        const SizedBox(height: 16),

                        // Flutter 3.47: dùng initialValue thay cho value (đã deprecated)
                        DropdownButtonFormField<School>(
                          isExpanded: true,
                          initialValue: _selectedSchool,
                          decoration: const InputDecoration(
                            labelText: 'Trường học',
                            prefixIcon: Icon(Icons.school),
                            border: OutlineInputBorder(),
                            contentPadding: EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 16,
                            ),
                          ),
                          selectedItemBuilder: (context) {
                            return _schools.map((school) {
                              return Align(
                                alignment: Alignment.centerLeft,
                                child: Text(
                                  school.tenTruong,
                                  overflow: TextOverflow.ellipsis,
                                  maxLines: 1,
                                ),
                              );
                            }).toList();
                          },
                          items: _schools.map((school) {
                            return DropdownMenuItem(
                              value: school,
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  vertical: 4,
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      school.tenTruong,
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                    Text(
                                      '@${school.mienEmailEdu}',
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: Colors.grey[600],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          }).toList(),
                          onChanged: _loading
                              ? null
                              : (value) =>
                                    setState(() => _selectedSchool = value),
                          validator: (value) =>
                              value == null ? 'Vui lòng chọn trường' : null,
                        ),

                        const SizedBox(height: 16),

                        TextFormField(
                          controller: _hoTenCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Họ tên',
                            border: OutlineInputBorder(),
                            prefixIcon: Icon(Icons.person),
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
                          controller: _emailCtrl,
                          keyboardType: TextInputType.emailAddress,
                          decoration: InputDecoration(
                            labelText: 'Email EDU',
                            helperText: selectedDomain == null
                                ? null
                                : 'Ví dụ: yourname@$selectedDomain',
                            border: const OutlineInputBorder(),
                            prefixIcon: const Icon(Icons.email),
                          ),
                          validator: (value) {
                            if (value == null || value.trim().isEmpty) {
                              return 'Vui lòng nhập email';
                            }
                            if (!value.contains('@')) {
                              return 'Email không hợp lệ';
                            }
                            return null;
                          },
                        ),

                        const SizedBox(height: 16),

                        TextFormField(
                          controller: _passwordCtrl,
                          obscureText: _obscure,
                          decoration: InputDecoration(
                            labelText: 'Mật khẩu',
                            border: const OutlineInputBorder(),
                            prefixIcon: const Icon(Icons.lock),
                            suffixIcon: IconButton(
                              icon: Icon(
                                _obscure
                                    ? Icons.visibility
                                    : Icons.visibility_off,
                              ),
                              onPressed: () {
                                setState(() => _obscure = !_obscure);
                              },
                            ),
                          ),
                          validator: (value) {
                            if (value == null || value.length < 6) {
                              return 'Mật khẩu ít nhất 6 ký tự';
                            }
                            return null;
                          },
                        ),

                        const SizedBox(height: 16),

                        TextFormField(
                          controller: _confirmCtrl,
                          obscureText: true,
                          decoration: const InputDecoration(
                            labelText: 'Nhập lại mật khẩu',
                            border: OutlineInputBorder(),
                            prefixIcon: Icon(Icons.lock_outline),
                          ),
                          validator: (value) {
                            if (value != _passwordCtrl.text) {
                              return 'Mật khẩu nhập lại không khớp';
                            }
                            return null;
                          },
                        ),

                        const SizedBox(height: 24),

                        SizedBox(
                          width: double.infinity,
                          child: FilledButton(
                            onPressed: _loading ? null : _register,
                            child: _loading
                                ? const SizedBox(
                                    width: 22,
                                    height: 22,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                    ),
                                  )
                                : const Text('Đăng ký'),
                          ),
                        ),

                        const SizedBox(height: 12),

                        TextButton(
                          onPressed: _loading
                              ? null
                              : () => Navigator.pop(context),
                          child: const Text('Đã có tài khoản? Đăng nhập'),
                        ),
                      ],
                    ),
                  ),
          ),
        ),
      ),
    );
  }
}
