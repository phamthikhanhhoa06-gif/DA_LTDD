import 'dart:async';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../services/auth_api.dart';

class VerifyEmailScreen extends StatefulWidget {
  const VerifyEmailScreen({super.key});

  @override
  State<VerifyEmailScreen> createState() => _VerifyEmailScreenState();
}

class _VerifyEmailScreenState extends State<VerifyEmailScreen> {
  final _authApi = AuthApi();

  bool _loading = false;
  bool _resending = false;
  int _cooldown = 0;
  Timer? _timer;
  bool _receivedInitialCooldown = false;

  User? get _user => FirebaseAuth.instance.currentUser;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();

    // The registration flow has already sent an email once.
    if (!_receivedInitialCooldown &&
        ModalRoute.of(context)?.settings.arguments == true) {
      _receivedInitialCooldown = true;
      _startCooldown();
    }
  }

  void _startCooldown({int seconds = 60}) {
    _timer?.cancel();

    setState(() => _cooldown = seconds);

    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }

      if (_cooldown <= 1) {
        timer.cancel();
        setState(() => _cooldown = 0);
      } else {
        setState(() => _cooldown--);
      }
    });
  }

  Future<void> _resendEmail() async {
    final user = _user;

    if (user == null) {
      Navigator.pushReplacementNamed(context, '/login');
      return;
    }

    if (_cooldown > 0 || _resending) return;

    setState(() => _resending = true);

    try {
      await user.sendEmailVerification();
      _startCooldown();
      if (mounted) setState(() => _resending = false);
      _showMessage('Đã gửi lại email xác thực');
    } on FirebaseAuthException catch (e) {
      if (e.code == 'too-many-requests') {
        _startCooldown(seconds: 600);
        if (mounted) setState(() => _resending = false);
        _showMessage(
          'Firebase đang tạm giới hạn việc gửi email từ thiết bị này. '
          'Vui lòng chờ ít nhất 10 phút rồi thử lại.',
        );
        return;
      }
      if (mounted) setState(() => _resending = false);
      _showMessage(e.message ?? 'Không gửi được email xác thực');
    }
  }

  Future<void> _checkVerified() async {
    final user = _user;

    if (user == null) {
      Navigator.pushReplacementNamed(context, '/login');
      return;
    }

    setState(() => _loading = true);

    try {
      await user.reload();

      final freshUser = FirebaseAuth.instance.currentUser;

      if (freshUser == null) {
        throw Exception('Không lấy được Firebase user');
      }

      if (!freshUser.emailVerified) {
        _showMessage(
          'Email vẫn chưa được xác thực. Vui lòng kiểm tra hộp thư.',
        );
        return;
      }

      final token = await freshUser.getIdToken(true);

      if (token == null) {
        throw Exception('Không lấy được Firebase ID Token');
      }

      await _authApi.syncEmailVerification(token);

      if (!mounted) return;
      Navigator.pushReplacementNamed(context, '/home');
    } catch (e) {
      _showMessage(e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  Future<void> _logout() async {
    await FirebaseAuth.instance.signOut();

    if (!mounted) return;
    Navigator.pushReplacementNamed(context, '/login');
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  @override
  Widget build(BuildContext context) {
    final email = _user?.email ?? '';

    return Scaffold(
      appBar: AppBar(
        title: const Text('Chờ xác thực email'),
        automaticallyImplyLeading: false,
      ),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(
                  Icons.mark_email_unread,
                  size: 88,
                  color: Colors.orange,
                ),
                const SizedBox(height: 24),
                Text(
                  'Vui lòng kiểm tra hòm thư EDU',
                  style: Theme.of(context).textTheme.headlineSmall,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 12),
                Text(
                  email,
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Firebase đã gửi email chứa link xác thực. '
                  'Bạn hãy mở email và bấm vào link xác thực. '
                  'Sau đó quay lại app và bấm nút bên dưới.',
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 32),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton.icon(
                    onPressed: _loading ? null : _checkVerified,
                    icon: _loading
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.verified),
                    label: const Text('Tôi đã xác thực'),
                  ),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: _cooldown > 0 || _resending
                        ? null
                        : _resendEmail,
                    icon: _resending
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.refresh),
                    label: Text(
                      _cooldown > 0
                          ? 'Gửi lại sau $_cooldown giây'
                          : 'Gửi lại email xác thực',
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                TextButton(onPressed: _logout, child: const Text('Đăng xuất')),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
