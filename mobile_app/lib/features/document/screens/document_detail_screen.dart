import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:syncfusion_flutter_pdfviewer/pdfviewer.dart';

import '../services/document_api.dart';
import '../services/document_local_db.dart';
import '../../social/widgets/document_social_section.dart';

class DocumentDetailScreen extends StatefulWidget {
  final int documentId;

  const DocumentDetailScreen({
    super.key,
    required this.documentId,
  });

  @override
  State<DocumentDetailScreen> createState() => _DocumentDetailScreenState();
}

class _DocumentDetailScreenState extends State<DocumentDetailScreen> {
  final DocumentApi _documentApi = DocumentApi();

  Map<String, dynamic>? _document;
  String? _signedDownloadUrl;
  String? _offlinePath;

  bool _isLoading = true;
  bool _isCreatingLink = false;
  bool _isDownloading = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _loadDocument();
  }

  Future<void> _loadDocument() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final document = await _documentApi.getDocumentDetail(widget.documentId);
      Map<String, dynamic>? offline;
      try {
        offline = await DocumentLocalDb.instance.getDownloadedDocument(
          widget.documentId,
        );
      } catch (_) {
        // SQLite không khả dụng (ví dụ chạy trên web) -> bỏ qua dữ liệu offline.
      }

      if (!mounted) return;

      setState(() {
        _document = document;
        _offlinePath = offline?['local_path']?.toString();
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;

      setState(() {
        _errorMessage = _cleanError(e);
        _isLoading = false;
      });
    }
  }

  Future<void> _createSignedDownloadLink() async {
    if (_isCreatingLink || _isDownloading) return;

    setState(() {
      _isCreatingLink = true;
      _signedDownloadUrl = null;
    });

    try {
      final signedUrl = await _documentApi.getDownloadUrl(widget.documentId);

      if (!mounted) return;

      setState(() {
        _signedDownloadUrl = signedUrl;
      });

      await _showDownloadLinkDialog(signedUrl);
    } catch (e) {
      if (!mounted) return;
      _showMessage(_cleanError(e));
    } finally {
      if (!mounted) return;
      setState(() {
        _isCreatingLink = false;
      });
    }
  }

  Future<void> _downloadFromSignedUrl(String signedUrl, {bool closeDialog = false}) async {
    if (_isDownloading) return;

    if (closeDialog) {
      Navigator.of(context).pop();
    }

    setState(() {
      _isDownloading = true;
    });

    try {
      final bytes = await _documentApi.downloadFileFromSignedUrl(signedUrl);
      final localPath = await _saveDownloadedFileLocally(bytes);

      // Chỉ ghi nhận lượt tải sau khi bytes đã tải thành công và được lưu local.
      final completeResult = await _documentApi.completeDownload(widget.documentId);

      if (!mounted) return;

      final serverDownloads = completeResult['luot_tai'];
      setState(() {
        _offlinePath = localPath;
        _signedDownloadUrl = null;
        if (_document != null) {
          final currentDownloads =
              int.tryParse(_document!['luot_tai']?.toString() ?? '') ?? 0;
          final parsedServerDownloads =
              int.tryParse(serverDownloads?.toString() ?? '');
          _document = {
            ..._document!,
            'luot_tai': parsedServerDownloads ?? (currentDownloads + 1),
          };
        }
      });

      _showMessage('Tải tài liệu thành công và đã lưu để sử dụng offline.');
    } catch (e) {
      if (!mounted) return;
      _showMessage(_cleanError(e));
    } finally {
      if (!mounted) return;
      setState(() {
        _isDownloading = false;
      });
    }
  }

  Future<String> _saveDownloadedFileLocally(List<int> bytes) async {
    final directory = await getApplicationDocumentsDirectory();
    final originalName = _document?['ten_file_goc']?.toString();
    final title = _document?['tieu_de']?.toString() ?? 'tai_lieu';
    final format = (_document?['dinh_dang_file']?.toString() ?? 'bin')
        .replaceFirst('.', '')
        .toLowerCase();

    final rawName = (originalName == null || originalName.trim().isEmpty)
        ? '$title.$format'
        : originalName;

    final safeName = rawName.replaceAll(RegExp(r'[\\/:*?"<>|]'), '_');
    final file = File('${directory.path}/$safeName');

    await file.writeAsBytes(bytes, flush: true);

    await DocumentLocalDb.instance.saveDownloadedDocument(
      maTaiLieu: widget.documentId,
      tieuDe: title,
      localPath: file.path,
      dinhDangFile: _document?['dinh_dang_file']?.toString(),
      dungLuong: bytes.length,
    );

    return file.path;
  }

  Future<void> _showPreview() async {
    final format = (_document?['dinh_dang_file']?.toString() ?? '')
        .replaceFirst('.', '')
        .toLowerCase();

    if (format != 'pdf') {
      _showMessage(
        'Preview hiện hỗ trợ PDF. File Office có thể tải xuống để sử dụng.',
      );
      return;
    }

    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) => const Center(child: CircularProgressIndicator()),
    );

    try {
      final bytes = await _documentApi.getPreviewBytes(widget.documentId);

      if (!mounted) return;
      Navigator.of(context).pop();

      await Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => _PdfPreviewScreen(
            bytes: Uint8List.fromList(bytes),
            title: _document?['tieu_de']?.toString() ?? 'Preview PDF',
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      Navigator.of(context).pop();
      _showMessage(_cleanError(e));
    }
  }

  Future<void> _showDownloadLinkDialog(String signedUrl) async {
    await showDialog<void>(
      context: context,
      builder: (dialogContext) {
        return AlertDialog(
          title: const Row(
            children: [
              Icon(Icons.link, color: Color(0xFF0D47A1)),
              SizedBox(width: 8),
              Expanded(child: Text('Link tải tài liệu')),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Link tải bảo mật (Signed URL) có hiệu lực trong 5 phút. Sau 5 phút link sẽ tự động hết hạn, bạn có thể tạo lại link mới bất cứ lúc nào.',
                style: TextStyle(fontSize: 13, height: 1.4),
              ),
              const SizedBox(height: 14),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: const Color(0xFFF1F6FA),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: SelectableText(
                  signedUrl,
                  style: const TextStyle(
                    color: Color(0xFF1565C0),
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(),
              child: const Text('Đóng'),
            ),
            FilledButton.icon(
              onPressed: () => _downloadFromSignedUrl(signedUrl, closeDialog: true),
              icon: const Icon(Icons.download),
              label: const Text('Bấm vào link để tải'),
            ),
          ],
        );
      },
    );
  }

  String _cleanError(Object error) {
    return error.toString().replaceFirst('Exception: ', '');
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
        title: const Text(
          'Chi tiết tài liệu',
          style: TextStyle(fontWeight: FontWeight.bold),
        ),
        backgroundColor: const Color(0xFF0D47A1),
        foregroundColor: Colors.white,
        elevation: 0,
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
              const Icon(Icons.error_outline, size: 56, color: Colors.redAccent),
              const SizedBox(height: 16),
              Text(_errorMessage!, textAlign: TextAlign.center),
              const SizedBox(height: 20),
              ElevatedButton.icon(
                onPressed: _loadDocument,
                icon: const Icon(Icons.refresh),
                label: const Text('Thử lại'),
              ),
            ],
          ),
        ),
      );
    }

    if (_document == null) {
      return const Center(child: Text('Không tìm thấy tài liệu'));
    }

    return RefreshIndicator(
      onRefresh: _loadDocument,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _buildHeaderCard(),
          const SizedBox(height: 14),
          _buildInfoCard(),
          const SizedBox(height: 14),
          _buildActionCard(),
          if (_offlinePath != null) ...[
            const SizedBox(height: 14),
            _buildOfflineCard(),
          ],
          const SizedBox(height: 14),
          DocumentSocialSection(
            maTaiLieu: widget.documentId,
            onRated: _loadDocument,
          ),
        ],
      ),
    );
  }

  Widget _buildHeaderCard() {
    final title = _document!['tieu_de']?.toString() ?? 'Không có tiêu đề';
    final status = _document!['trang_thai']?.toString() ?? '';
    final subject = _document!['ten_mon_hoc']?.toString() ?? 'Chưa cập nhật';
    final type = _document!['ten_loai']?.toString() ?? 'Chưa cập nhật';

    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 54,
                  height: 54,
                  decoration: BoxDecoration(
                    color: const Color(0xFFE3F2FD),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: const Icon(
                    Icons.description_outlined,
                    color: Color(0xFF0D47A1),
                    size: 30,
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: const TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text('$subject • $type'),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            _statusChip(status),
          ],
        ),
      ),
    );
  }

  Widget _buildInfoCard() {
    final description = _document!['mo_ta']?.toString();
    final teacher = _document!['ten_giang_vien']?.toString();
    final schoolYear = _document!['nam_hoc']?.toString();
    final format = _document!['dinh_dang_file']?.toString() ?? 'Không rõ';
    final size = _document!['dung_luong'];
    final views = _document!['luot_xem'] ?? 0;
    final downloads = _document!['luot_tai'] ?? 0;
    final uploader = _document!['ten_nguoi_dang']?.toString() ?? 'Không rõ';

    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Thông tin tài liệu',
              style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 14),
            if (description != null && description.trim().isNotEmpty)
              _infoRow(Icons.notes_outlined, 'Mô tả', description),
            _infoRow(Icons.person_outline, 'Người đăng', uploader),
            if (teacher != null && teacher.trim().isNotEmpty)
              _infoRow(Icons.school_outlined, 'Giảng viên', teacher),
            if (schoolYear != null && schoolYear.trim().isNotEmpty)
              _infoRow(Icons.calendar_today_outlined, 'Năm học', schoolYear),
            _infoRow(Icons.insert_drive_file_outlined, 'Định dạng', format),
            _infoRow(Icons.data_usage_outlined, 'Dung lượng', _formatBytes(size)),
            _infoRow(Icons.visibility_outlined, 'Lượt xem', '$views'),
            _infoRow(Icons.download_outlined, 'Lượt tải', '$downloads'),
          ],
        ),
      ),
    );
  }

  Widget _buildActionCard() {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          children: [
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: _isCreatingLink || _isDownloading
                    ? null
                    : _showPreview,
                icon: const Icon(Icons.visibility_outlined),
                label: const Text('Xem trước tài liệu'),
              ),
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: _isCreatingLink || _isDownloading
                    ? null
                    : _createSignedDownloadLink,
                icon: _isCreatingLink
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.link),
                label: Text(
                  _isCreatingLink ? 'Đang tạo link...' : 'Tạo link tải',
                ),
              ),
            ),
            if (_isDownloading) ...[
              const SizedBox(height: 12),
              const LinearProgressIndicator(),
              const SizedBox(height: 8),
              const Text('Đang tải và lưu tài liệu...'),
            ],
            if (_signedDownloadUrl != null && !_isCreatingLink) ...[
              const SizedBox(height: 14),
              _buildLinkCard(_signedDownloadUrl!),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildLinkCard(String signedUrl) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFFEAF4FF),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFF90CAF9)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Link tải',
            style: TextStyle(fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 8),
          SelectableText(
            signedUrl,
            style: const TextStyle(
              color: Color(0xFF1565C0),
              decoration: TextDecoration.underline,
              fontSize: 12,
            ),
          ),
          const SizedBox(height: 10),
          FilledButton.icon(
            onPressed: _isDownloading
                ? null
                : () => _downloadFromSignedUrl(signedUrl),
            icon: const Icon(Icons.download),
            label: const Text('Bấm link để tải'),
          ),
        ],
      ),
    );
  }

  Widget _buildOfflineCard() {
    return Card(
      elevation: 0,
      color: const Color(0xFFE8F5E9),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Row(
          children: [
            const Icon(Icons.offline_pin, color: Colors.green, size: 32),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                'Tài liệu đã được lưu offline.\n${_offlinePath!}',
                style: const TextStyle(fontSize: 13),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _infoRow(IconData icon, String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 11),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 20, color: const Color(0xFF1565C0)),
          const SizedBox(width: 10),
          SizedBox(
            width: 90,
            child: Text(
              label,
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
          ),
          Expanded(child: Text(value)),
        ],
      ),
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
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(30),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: foreground,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  String _formatBytes(dynamic value) {
    final bytes = value is num ? value.toInt() : int.tryParse('$value');
    if (bytes == null || bytes <= 0) return 'Chưa cập nhật';
    if (bytes < 1024) return '$bytes B';
    if (bytes < 1024 * 1024) {
      return '${(bytes / 1024).toStringAsFixed(1)} KB';
    }
    return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }
}

class _PdfPreviewScreen extends StatelessWidget {
  final Uint8List bytes;
  final String title;

  const _PdfPreviewScreen({
    required this.bytes,
    required this.title,
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        backgroundColor: const Color(0xFF0D47A1),
        foregroundColor: Colors.white,
      ),
      body: SfPdfViewer.memory(bytes),
    );
  }
}