import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../services/biometric_service.dart';
import '../services/auth_api.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();

  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();

  final _authApi = AuthApi();
  final _biometricService = BiometricService();

  bool _loading = false;
  bool _obscure = true;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _biometricLogin() async {
    // Sinh trắc học chỉ mở được phiên Firebase đã tồn tại.
    final user = FirebaseAuth.instance.currentUser;

    if (user == null) {
      _showError(
        'Vui lòng đăng nhập bằng email/mật khẩu ít nhất một lần trước khi dùng sinh trắc học.',
      );
      return;
    }

    setState(() => _loading = true);

    try {
      // 1. Hiện hộp thoại quét vân tay / Face ID
      final success = await _biometricService.authenticate();

      if (!success) {
        if (mounted) {
          _showError(
            'Xác thực sinh trắc học thất bại hoặc thiết bị chưa hỗ trợ.',
          );
        }
        return;
      }

      // 2. Làm mới Firebase user
      await user.reload();

      final freshUser = FirebaseAuth.instance.currentUser;

      if (freshUser == null) {
        throw Exception('Không lấy được thông tin người dùng.');
      }

      // 3. Kiểm tra email đã xác thực chưa
      if (!freshUser.emailVerified) {
        if (!mounted) return;

        Navigator.pushReplacementNamed(context, '/verify-email');
        return;
      }

      // 4. Lấy token mới và kiểm tra trạng thái tài khoản trên backend
      final token = await freshUser.getIdToken(true);

      if (token == null) {
        throw Exception('Không lấy được Firebase ID Token.');
      }

      // Backend sẽ verify token, kiểm tra user trong SQL,
      // kiểm tra active / locked.
      await _authApi.me(token);

      // 5. Thành công -> vào Home
      if (!mounted) return;

      Navigator.pushReplacementNamed(context, '/home');
    } on FirebaseAuthException catch (e) {
      if (mounted) {
        _showError(_firebaseError(e));
      }
    } catch (e) {
      if (mounted) {
        _showError(e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  Future<void> _login() async {
    if (!_formKey.currentState!.validate()) return;

    FocusScope.of(context).unfocus();

    setState(() => _loading = true);

    try {
      final email = _emailCtrl.text.trim().toLowerCase();
      final password = _passwordCtrl.text;

      final credential = await FirebaseAuth.instance.signInWithEmailAndPassword(
        email: email,
        password: password,
      );

      await credential.user?.reload();

      final user = FirebaseAuth.instance.currentUser;

      if (user == null) {
        throw Exception('Không lấy được Firebase user');
      }

      if (!user.emailVerified) {
        if (!mounted) return;
        Navigator.pushReplacementNamed(context, '/verify-email');
        return;
      }

      final token = await user.getIdToken(true);

      if (token == null) {
        throw Exception('Không lấy được Firebase ID Token');
      }

      await _authApi.syncEmailVerification(token);
      await _authApi.me(token);

      if (!mounted) return;
      Navigator.pushReplacementNamed(context, '/home');
    } on FirebaseAuthException catch (e) {
      _showError(_firebaseError(e));
    } catch (e) {
      _showError(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  String _firebaseError(FirebaseAuthException e) {
    switch (e.code) {
      case 'user-not-found':
        return 'Email chưa được đăng ký';
      case 'wrong-password':
      case 'invalid-credential':
        return 'Email hoặc mật khẩu không đúng';
      case 'user-disabled':
        return 'Tài khoản đã bị khóa';
      case 'too-many-requests':
        return 'Thử quá nhiều lần, vui lòng thử lại sau';
      case 'network-request-failed':
        return 'Lỗi mạng. Kiểm tra kết nối Internet.';
      default:
        return e.message ?? 'Lỗi đăng nhập';
    }
  }

  void _showError(String message) {
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Form(
              key: _formKey,
              child: Column(
                children: [
                  const Icon(Icons.school, size: 72, color: Colors.blue),
                  const SizedBox(height: 16),
                  Text(
                    'Đăng nhập',
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                  const SizedBox(height: 32),
                  TextFormField(
                    controller: _emailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(
                      labelText: 'Email EDU',
                      prefixIcon: Icon(Icons.email),
                      border: OutlineInputBorder(),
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
                      prefixIcon: const Icon(Icons.lock),
                      border: const OutlineInputBorder(),
                      suffixIcon: IconButton(
                        icon: Icon(
                          _obscure ? Icons.visibility : Icons.visibility_off,
                        ),
                        onPressed: () {
                          setState(() => _obscure = !_obscure);
                        },
                      ),
                    ),
                    validator: (value) {
                      if (value == null || value.isEmpty) {
                        return 'Vui lòng nhập mật khẩu';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 24),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: _loading ? null : _login,
                      child: _loading
                          ? const SizedBox(
                              width: 22,
                              height: 22,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Text('Đăng nhập'),
                    ),
                  ),
                  const SizedBox(height: 12),

                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: _loading ? null : _biometricLogin,
                      icon: const Icon(Icons.fingerprint),
                      label: const Text('Đăng nhập bằng vân tay / Face ID'),
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextButton(
                    onPressed: _loading
                        ? null
                        : () => Navigator.pushNamed(context, '/register'),
                    child: const Text('Chưa có tài khoản? Đăng ký'),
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
