import 'package:flutter/material.dart';

import '../models/document_model.dart';
import '../services/local_history_service.dart';
import '../social_navigation.dart';
import '../social_theme.dart';
import '../widgets/document_card_widget.dart';

/// Danh sách "Tài liệu đã lưu" — đọc hoàn toàn từ SQLite (TAI_LIEU_DA_LUU_LOCAL),
/// xem được cả khi mất mạng.
class SavedDocumentsScreen extends StatefulWidget {
  const SavedDocumentsScreen({super.key});

  @override
  State<SavedDocumentsScreen> createState() => _SavedDocumentsScreenState();
}

class _SavedDocumentsScreenState extends State<SavedDocumentsScreen> {
  final _local = LocalHistoryService();
  List<DocumentModel> _items = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final items = await _local.getSavedDocuments();
    if (!mounted) return;
    setState(() {
      _items = items;
      _loading = false;
    });
  }

  Future<void> _unsave(DocumentModel doc) async {
    await _local.unsaveDocument(doc.maTaiLieu);
    await _load();
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: const Text('Đã bỏ lưu'),
        action: SnackBarAction(
          label: 'Hoàn tác',
          onPressed: () async {
            await _local.saveDocument(doc);
            _load();
          },
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: SocialColors.background,
      appBar: const SocialAppBar(title: 'Tài liệu đã lưu', subtitle: 'SQLite • Offline'),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: _items.isEmpty
                  ? ListView(
                      children: const [
                        SizedBox(height: 120),
                        Icon(Icons.bookmark_border, size: 56, color: SocialColors.textSecondary),
                        SizedBox(height: 12),
                        Center(
                          child: Text('Chưa lưu tài liệu nào',
                              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
                        ),
                        SizedBox(height: 4),
                        Center(
                          child: Text('Nhấn biểu tượng 🔖 trên thẻ tài liệu để lưu',
                              style: TextStyle(color: SocialColors.textSecondary)),
                        ),
                      ],
                    )
                  : ListView(
                      padding: const EdgeInsets.only(top: 12, bottom: 24),
                      children: [
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                          child: Row(
                            children: [
                              const Icon(Icons.storage_rounded, size: 18, color: SocialColors.primaryDark),
                              const SizedBox(width: 6),
                              Text('${_items.length} tài liệu', style: SocialStyles.sectionTitle),
                              const SizedBox(width: 8),
                              const SocialTag('TAI_LIEU_DA_LUU_LOCAL'),
                            ],
                          ),
                        ),
                        ..._items.map((doc) => DocumentCardWidget(
                              document: doc,
                              isSaved: true,
                              onTap: () => SocialNavigation.openCommunity(context, doc.maTaiLieu, document: doc),
                              onRatingTap: () =>
                                  SocialNavigation.openCommunity(context, doc.maTaiLieu, document: doc),
                              onRead: () => SocialNavigation.openDocumentDetail(context, doc.maTaiLieu),
                              onDownload: () => SocialNavigation.openDocumentDetail(context, doc.maTaiLieu),
                              onBookmark: () => _unsave(doc),
                            )),
                      ],
                    ),
            ),
    );
  }
}
