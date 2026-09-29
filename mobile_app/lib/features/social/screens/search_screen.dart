import 'package:flutter/material.dart';
import '../models/document_model.dart';
import '../services/search_service.dart';
import '../services/local_history_service.dart';
import '../widgets/search_bar_widget.dart';
import '../widgets/document_card_widget.dart';

class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final _searchService = SearchService();
  final _localHistory = LocalHistoryService();

  List<DocumentModel> _results = [];
  List<String> _recentKeywords = [];
  bool _isLoading = false;
  bool _showRecent = false;
  String? _errorMessage;

  // TODO: gắn thêm state cho bộ lọc (maTruong, maMonHoc, maLoai, namHoc, sort)
  // khi đã có màn hình/bottom sheet chọn bộ lọc.

  Future<void> _loadRecentKeywords() async {
    final keywords = await _localHistory.getRecentKeywords();
    setState(() => _recentKeywords = keywords);
  }

  Future<void> _search(String query) async {
    setState(() {
      _isLoading = true;
      _showRecent = false;
      _errorMessage = null;
    });

    try {
      final results = await _searchService.searchDocuments(query: query);
      await _localHistory.saveSearchKeyword(query);
      setState(() => _results = results);
    } catch (e) {
      setState(() => _errorMessage = 'Không tìm được kết quả: $e');
    } finally {
      setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Tìm kiếm tài liệu')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: SearchBarWidget(
              onSubmitted: _search,
              onFocus: () async {
                await _loadRecentKeywords();
                setState(() => _showRecent = true);
              },
            ),
          ),
          if (_isLoading) const LinearProgressIndicator(),
          if (_errorMessage != null)
            Padding(
              padding: const EdgeInsets.all(12),
              child: Text(_errorMessage!, style: const TextStyle(color: Colors.red)),
            ),
          Expanded(
            child: _showRecent ? _buildRecentKeywords() : _buildResults(),
          ),
        ],
      ),
    );
  }

  Widget _buildRecentKeywords() {
    if (_recentKeywords.isEmpty) {
      return const Center(child: Text('Chưa có lịch sử tìm kiếm'));
    }
    return ListView(
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text('Tìm kiếm gần đây', style: TextStyle(fontWeight: FontWeight.bold)),
              TextButton(
                onPressed: () async {
                  await _localHistory.clearAllKeywords();
                  await _loadRecentKeywords();
                },
                child: const Text('Xóa tất cả'),
              ),
            ],
          ),
        ),
        ..._recentKeywords.map(
          (kw) => ListTile(
            leading: const Icon(Icons.history),
            title: Text(kw),
            trailing: IconButton(
              icon: const Icon(Icons.close, size: 18),
              onPressed: () async {
                await _localHistory.deleteKeyword(kw);
                await _loadRecentKeywords();
              },
            ),
            onTap: () => _search(kw),
          ),
        ),
      ],
    );
  }

  Widget _buildResults() {
    if (_results.isEmpty) {
      return const Center(child: Text('Nhập từ khóa để tìm tài liệu'));
    }
    return ListView.builder(
      itemCount: _results.length,
      itemBuilder: (context, index) {
        final doc = _results[index];
        return DocumentCardWidget(
          document: doc,
          onTap: () {
            // TODO: điều hướng sang màn hình Chi tiết tài liệu (do B phụ trách)
            // Navigator.pushNamed(context, '/document-detail', arguments: doc.maTaiLieu);
          },
        );
      },
    );
  }
}
