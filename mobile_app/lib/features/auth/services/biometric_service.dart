import 'package:local_auth/local_auth.dart';

class BiometricService {
  final LocalAuthentication _localAuth = LocalAuthentication();

  Future<bool> canUseBiometric() async {
    try {
      final isDeviceSupported = await _localAuth.isDeviceSupported();
      final canCheckBiometrics = await _localAuth.canCheckBiometrics;

      return isDeviceSupported && canCheckBiometrics;
    } catch (_) {
      return false;
    }
  }

  Future<bool> authenticate() async {
    try {
      if (!await canUseBiometric()) {
        return false;
      }

      return await _localAuth.authenticate(
        localizedReason: 'Xác thực để truy cập Student Docs',
      );
    } catch (_) {
      return false;
    }
  }
}