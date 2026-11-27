import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:sqflite/sqflite.dart';
import 'package:sqflite_common_ffi_web/sqflite_ffi_web.dart';

import 'core/session_handler.dart';
import 'features/auth/screens/home_screen.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/auth/screens/register_screen.dart';
import 'features/auth/screens/verify_email_screen.dart';
import 'features/document/screens/my_documents_screen.dart';
import 'features/document/screens/offline_documents_screen.dart';
import 'features/document/screens/upload_document_screen.dart';
import 'features/feedback/screens/feedback_screen.dart';
import 'features/notifications/screens/notifications_screen.dart';
import 'features/profile/screens/profile_screen.dart';
import 'features/settings/screens/settings_screen.dart';
import 'features/skeleton/app_skeleton.dart';
import 'features/skeleton/splash_screen.dart';
import 'features/social/screens/search_screen.dart';
import 'firebase_options.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Khởi tạo cơ sở dữ liệu SQLite cho Web (IndexedDB / WebAssembly)
  if (kIsWeb) {
    databaseFactory = databaseFactoryFfiWeb;
  }

  // Khởi tạo Firebase
  await Firebase.initializeApp(
    options: DefaultFirebaseOptions.currentPlatform,
  );

  runApp(const StudentDocsApp());
}

class StudentDocsApp extends StatelessWidget {
  const StudentDocsApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      navigatorKey: SessionHandler.navigatorKey,
      title: 'Student Docs',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorSchemeSeed: const Color(0xFF0D6EFD),
        useMaterial3: true,
      ),

      // Màn hình khởi động mặc định (Xác thực người dùng)
      initialRoute: '/login',

      routes: {
        // Xác thực người dùng (Auth)
        '/login': (_) => const LoginScreen(),
        '/register': (_) => const RegisterScreen(),
        '/verify-email': (_) => const VerifyEmailScreen(),

        // Màn hình chính & Điều hướng
        '/home': (_) => const HomeScreen(),
        '/main': (_) => const AppSkeleton(),
        '/splash': (_) => const SplashScreen(),

        // Các tính năng cộng đồng & Cá nhân
        '/search': (_) => const SearchScreen(),
        '/notifications': (_) => const NotificationsScreen(),
        '/feedback': (_) => const FeedbackScreen(),
        '/profile': (_) => const ProfileScreen(),
        '/settings': (_) => const SettingsScreen(),

        // Quản lý tài liệu học tập
        '/my-documents': (_) => const MyDocumentsScreen(),
        '/upload-document': (_) => const UploadDocumentScreen(),
        '/offline-documents': (_) => const OfflineDocumentsScreen(),
      },
    );
  }
}