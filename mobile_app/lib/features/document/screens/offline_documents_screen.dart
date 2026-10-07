import 'dart:io';

import 'package:flutter/material.dart';
import 'package:open_filex/open_filex.dart';

import '../services/document_local_db.dart';

class OfflineDocumentsScreen extends StatefulWidget {
  const OfflineDocumentsScreen({super.key});

  @override
  State<OfflineDocumentsScreen> createState() => _OfflineDocumentsScreenState();
}

class _OfflineDocumentsScreenState extends State<OfflineDocumentsScreen> {
  bool _isLoading = true;
  List<Map<String, dynamic>> _items = [];

  @override
  void initState() {
    super.initState();
    _loadOfflineDocuments();
  }

  Future<void> _loadOfflineDocuments() async {
    setState(() {
      _isLoading = true;
    });

    final items = await DocumentLocalDb.instance.getDownloadedDocuments();

    if (!mounted) return;
    setState(() {
      _items = items;
      _isLoading = false;
    });
  }

  Future<void> _openFile(Map<String, dynamic> item) async {
    final path = item['local_path']?.toString();

    if (path == null || path.isEmpty) {
      _showMessage('Không tìm thấy đường dẫn file offline.');
      return;
    }

    final file = File(path);
    if (!await file.exists()) {
      _showMessage('File offline không còn tồn tại trên thiết bị.');
      return;
    }

    final result = await OpenFilex.open(path);
    if (result.type != ResultType.done) {
      _showMessage(result.message);
    }
  }

  Future<void> _deleteItem(Map<String, dynamic> item) async {
    final id = int.tryParse('${item['ma_tai_lieu']}');
    if (id == null) return;

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Xoá bản offline?'),
        content: Text(
          'Bạn có muốn xoá bản ghi offline của "${item['tieu_de']}" không?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Huỷ'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Xoá'),
          ),
        ],
      ),
    );

    if (confirmed != true) return;

    await DocumentLocalDb.instance.deleteDownloadedDocument(id);
    await _loadOfflineDocuments();
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F9FC),
      appBar: AppBar(
        title: const Text('Tài liệu offline'),
        backgroundColor: const Color(0xFF0D47A1),
        foregroundColor: Colors.white,
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_items.isEmpty) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.offline_bolt_outlined, size: 60, color: Colors.black38),
              SizedBox(height: 12),
              Text('Chưa có tài liệu được lưu offline.'),
            ],
          ),
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadOfflineDocuments,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _items.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, index) {
          final item = _items[index];
          return Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
            child: ListTile(
              contentPadding: const EdgeInsets.all(12),
              leading: const CircleAvatar(
                backgroundColor: Color(0xFFE8F5E9),
                child: Icon(Icons.offline_pin, color: Colors.green),
              ),
              title: Text(
                item['tieu_de']?.toString() ?? 'Không có tiêu đề',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
              subtitle: Text(
                '${item['dinh_dang_file'] ?? ''} • ${item['ngay_tai'] ?? ''}',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
              onTap: () => _openFile(item),
              trailing: IconButton(
                tooltip: 'Xoá offline',
                onPressed: () => _deleteItem(item),
                icon: const Icon(Icons.delete_outline),
              ),
            ),
          );
        },
      ),
    );
  }
}
