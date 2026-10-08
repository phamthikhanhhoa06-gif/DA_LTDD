import 'package:flutter/material.dart';

import '../services/document_api.dart';
import 'document_detail_screen.dart';
import 'upload_document_screen.dart';

class MyDocumentsScreen extends StatefulWidget {
  const MyDocumentsScreen({super.key});

  @override
  State<MyDocumentsScreen> createState() => _MyDocumentsScreenState();
}

class _MyDocumentsScreenState extends State<MyDocumentsScreen> {
  final DocumentApi _documentApi = DocumentApi();

  bool _isLoading = true;
  String? _errorMessage;
  List<Map<String, dynamic>> _documents = [];

  @override
  void initState() {
    super.initState();
    _loadDocuments();
  }

  Future<void> _loadDocuments() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final documents = await _documentApi.getMyDocuments();

      if (!mounted) return;
      setState(() {
        _documents = documents;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errorMessage = e.toString().replaceFirst('Exception: ', '');
        _isLoading = false;
      });
    }
  }

  Future<void> _openUpload() async {
    final result = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => const UploadDocumentScreen(),
      ),
    );

    if (result == true) {
      await _loadDocuments();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F9FC),
      appBar: AppBar(
        title: const Text(
          'Tài liệu của tôi',
          style: TextStyle(fontWeight: FontWeight.bold),
        ),
        backgroundColor: const Color(0xFF0D47A1),
        foregroundColor: Colors.white,
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openUpload,
        backgroundColor: const Color(0xFF0D47A1),
        foregroundColor: Colors.white,
        icon: const Icon(Icons.upload_file),
        label: const Text('Đăng tài liệu'),
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_errorMessage != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline, size: 54, color: Colors.redAccent),
              const SizedBox(height: 14),
              Text(_errorMessage!, textAlign: TextAlign.center),
              const SizedBox(height: 18),
              FilledButton.icon(
                onPressed: _loadDocuments,
                icon: const Icon(Icons.refresh),
                label: const Text('Thử lại'),
              ),
            ],
          ),
        ),
      );
    }

    if (_documents.isEmpty) {
      return RefreshIndicator(
        onRefresh: _loadDocuments,
        child: ListView(
          children: const [
            SizedBox(height: 180),
            Icon(Icons.folder_open_outlined, size: 64, color: Colors.black38),
            SizedBox(height: 14),
            Center(child: Text('Bạn chưa đăng tài liệu nào.')),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadDocuments,
      child: ListView.separated(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
        itemCount: _documents.length,
        separatorBuilder: (_, __) => const SizedBox(height: 12),
        itemBuilder: (_, index) {
          final document = _documents[index];
          return _documentCard(document);
        },
      ),
    );
  }

  Widget _documentCard(Map<String, dynamic> document) {
    final id = _toInt(document['ma_tai_lieu']);
    final title = document['tieu_de']?.toString() ?? 'Không có tiêu đề';
    final subject = document['ten_mon_hoc']?.toString() ?? 'Chưa có môn học';
    final format = document['dinh_dang_file']?.toString() ?? 'Không rõ';
    final status = document['trang_thai']?.toString() ?? '';
    final views = document['luot_xem'] ?? 0;
    final downloads = document['luot_tai'] ?? 0;

    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: id == null
            ? null
            : () async {
                await Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => DocumentDetailScreen(documentId: id),
                  ),
                );
                await _loadDocuments();
              },
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: const Color(0xFFE3F2FD),
                  borderRadius: BorderRadius.circular(13),
                ),
                child: const Icon(
                  Icons.description_outlined,
                  color: Color(0xFF0D47A1),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text('$subject • ${format.toUpperCase()}'),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        _smallStat(Icons.visibility_outlined, '$views'),
                        const SizedBox(width: 12),
                        _smallStat(Icons.download_outlined, '$downloads'),
                      ],
                    ),
                    const SizedBox(height: 9),
                    _statusChip(status),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right),
            ],
          ),
        ),
      ),
    );
  }

  Widget _smallStat(IconData icon, String value) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 16, color: Colors.black54),
        const SizedBox(width: 4),
        Text(value, style: const TextStyle(color: Colors.black54)),
      ],
    );
  }

  Widget _statusChip(String status) {
    String label;
    Color background;
    Color foreground;

    switch (status) {
      case 'approved':
        label = 'Đã duyệt';
        background = const Color(0xFFE8F5E9);
        foreground = Colors.green.shade800;
        break;
      case 'pending':
        label = 'Chờ duyệt';
        background = const Color(0xFFFFF3E0);
        foreground = Colors.orange.shade800;
        break;
      case 'rejected':
        label = 'Từ chối';
        background = const Color(0xFFFFEBEE);
        foreground = Colors.red.shade800;
        break;
      case 'hidden':
        label = 'Đã ẩn';
        background = const Color(0xFFECEFF1);
        foreground = Colors.blueGrey.shade800;
        break;
      default:
        label = status.isEmpty ? 'Không rõ' : status;
        background = const Color(0xFFE3F2FD);
        foreground = const Color(0xFF0D47A1);
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(30),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: foreground,
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  int? _toInt(dynamic value) {
    if (value is int) return value;
    return int.tryParse('$value');
  }
}
