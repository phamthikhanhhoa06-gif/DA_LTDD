import 'package:flutter/material.dart';

// Chỉ IMPORT màn hình của luồng B để điều hướng, không sửa file của B.
import '../document/screens/document_detail_screen.dart';
import 'models/document_model.dart';
import 'screens/document_community_screen.dart';
import 'screens/report_document_screen.dart';
import 'screens/saved_documents_screen.dart';
import 'screens/search_screen.dart';
import 'screens/social_home_screen.dart';

/// Điều hướng tập trung của luồng Search & Social.
class SocialNavigation {
  SocialNavigation._();

  /// Các route có tên của luồng C — gộp vào MaterialApp.routes trong main.dart:
  ///   routes: { ..., ...SocialNavigation.routes }
  static Map<String, WidgetBuilder> get routes => {
        '/social-home': (_) => const SocialHomeScreen(),
        '/search': (_) => const SearchScreen(),
        '/saved-documents': (_) => const SavedDocumentsScreen(),
      };

  /// Mở màn Chi tiết tài liệu (luồng B) — xem trước PDF / tải xuống.
  static Future<void> openDocumentDetail(BuildContext context, int maTaiLieu) {
    return Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => DocumentDetailScreen(documentId: maTaiLieu)),
    );
  }

  /// Mở màn Đánh giá & Bình luận (sr7).
  static Future<void> openCommunity(BuildContext context, int maTaiLieu, {DocumentModel? document}) {
    return Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => DocumentCommunityScreen(maTaiLieu: maTaiLieu, document: document)),
    );
  }

  /// Mở màn Báo cáo vi phạm tài liệu (sr8).
  static Future<void> openReport(BuildContext context, int maTaiLieu, {DocumentModel? document}) {
    return Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => ReportDocumentScreen(maTaiLieu: maTaiLieu, document: document)),
    );
  }

  static Future<void> openSearch(BuildContext context, {String? initialQuery, String? initialSort}) {
    return Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => SearchScreen(initialQuery: initialQuery, initialSort: initialSort),
      ),
    );
  }

  static Future<void> openSaved(BuildContext context) {
    return Navigator.of(context).push(MaterialPageRoute(builder: (_) => const SavedDocumentsScreen()));
  }
}

/// AppBar kiểu EduShare (logo + tiêu đề + phụ đề nhỏ) theo thiết kế Stitch.
class SocialAppBar extends StatelessWidget implements PreferredSizeWidget {
  final String title;
  final String? subtitle;
  final List<Widget>? actions;

  const SocialAppBar({super.key, required this.title, this.subtitle, this.actions});

  @override
  Size get preferredSize => const Size.fromHeight(64);

  @override
  Widget build(BuildContext context) {
    return AppBar(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.white,
      elevation: 0,
      toolbarHeight: 64,
      titleSpacing: Navigator.of(context).canPop() ? 0 : 16,
      title: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: const Color(0xFF0B57B7),
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(Icons.menu_book_rounded, color: Colors.white, size: 20),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  title,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Color(0xFF0A3D86),
                    fontWeight: FontWeight.w700,
                    fontSize: 19,
                  ),
                ),
                if (subtitle != null)
                  Text(
                    subtitle!.toUpperCase(),
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 10.5,
                      letterSpacing: 1.4,
                      color: Color(0xFF3A4A60),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
      actions: actions,
    );
  }
}
