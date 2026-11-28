import 'package:flutter/foundation.dart';
import 'package:local_auth/local_auth.dart';

class BiometricService {
  final LocalAuthentication _localAuth = LocalAuthentication();

  Future<bool> authenticate() async {
    final supported = await _localAuth.isDeviceSupported();
    final canCheck = await _localAuth.canCheckBiometrics;
    final available = await _localAuth.getAvailableBiometrics();

    debugPrint(
      '[BIO] supported=$supported, '
      'canCheck=$canCheck, '
      'available=$available',
    );

    if (!supported) {
      throw Exception('Thiết bị không hỗ trợ xác thực sinh trắc học.');
    }

    if (!canCheck || available.isEmpty) {
      throw Exception(
        'Chưa đăng ký vân tay trên emulator. '
        'Hãy hoàn tất đăng ký trong Android Settings.',
      );
    }

    try {
      final result = await _localAuth.authenticate(
        localizedReason: 'Xác thực để truy cập Student Docs',
      );

      debugPrint('[BIO] authenticate result=$result');
      return result;
    } catch (e) {
      debugPrint('[BIO] authenticate error: $e');
      rethrow;
    }
  }
}
