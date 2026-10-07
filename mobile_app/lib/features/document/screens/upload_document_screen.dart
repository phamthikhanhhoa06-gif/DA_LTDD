import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../services/document_api.dart';

class UploadDocumentScreen extends StatefulWidget {
  const UploadDocumentScreen({super.key});

  @override
  State<UploadDocumentScreen> createState() =>
      _UploadDocumentScreenState();
}

class _UploadDocumentScreenState
    extends State<UploadDocumentScreen> {
  final _formKey = GlobalKey<FormState>();

  final _titleController = TextEditingController();
  final _descriptionController = TextEditingController();
  final _subjectIdController = TextEditingController();
  final _typeIdController = TextEditingController();
  final _schoolYearController = TextEditingController();
  final _teacherController = TextEditingController();

  final DocumentApi _documentApi = DocumentApi();
  final ImagePicker _imagePicker = ImagePicker();

  File? _selectedFile;
  String? _selectedFileName;
  int? _selectedFileSize;

  bool _anonymous = false;
  bool _isUploading = false;

  static const int _maxFileSize = 50 * 1024 * 1024;

  static const Set<String> _allowedExtensions = {
    'pdf',
    'doc',
    'docx',
    'ppt',
    'pptx',
    'xls',
    'xlsx',
    'txt',
    'jpg',
    'jpeg',
    'png',
  };

  @override
  void dispose() {
    _titleController.dispose();
    _descriptionController.dispose();
    _subjectIdController.dispose();
    _typeIdController.dispose();
    _schoolYearController.dispose();
    _teacherController.dispose();

    super.dispose();
  }

  // ============================================================
  // CHỌN FILE TỪ THIẾT BỊ
  // ============================================================

  Future<void> _pickFile() async {
    if (_isUploading) return;

    try {
      final result = await FilePicker.pickFiles();

      if (result == null || result.isEmpty) {
        return;
      }

      final picked = result.single;

      if (picked.path == null || picked.path!.isEmpty) {
        _showMessage(
          'Không lấy được đường dẫn file.',
        );
        return;
      }

      final file = File(picked.path!);

      if (!await file.exists()) {
        _showMessage(
          'File không tồn tại trên thiết bị.',
        );
        return;
      }

      final size = await file.length();

      final extension =
          (picked.extension ?? '').toLowerCase();

      if (!_allowedExtensions.contains(extension)) {
        _showMessage(
          'Định dạng file không được hỗ trợ.',
        );
        return;
      }

      if (size > _maxFileSize) {
        _showMessage(
          'File vượt quá giới hạn 50 MB.',
        );
        return;
      }

      setState(() {
        _selectedFile = file;
        _selectedFileName = picked.name;
        _selectedFileSize = size;
      });

      _showMessage(
        'Đã chọn file: ${picked.name}',
      );
    } catch (e) {
      _showMessage(
        'Không thể chọn file: $e',
      );
    }
  }

  // ============================================================
  // CHỤP ẢNH TỪ CAMERA
  // ============================================================

  Future<void> _takePhoto() async {
    if (_isUploading) return;

    try {
      final XFile? photo = await _imagePicker.pickImage(
        source: ImageSource.camera,
        imageQuality: 90,
      );

      if (photo == null) {
        return;
      }

      final file = File(photo.path);

      if (!await file.exists()) {
        _showMessage(
          'Không tìm thấy ảnh vừa chụp.',
        );
        return;
      }

      final size = await file.length();

      if (size > _maxFileSize) {
        _showMessage(
          'Ảnh vượt quá giới hạn 50 MB.',
        );
        return;
      }

      setState(() {
        _selectedFile = file;
        _selectedFileName =
            'anh_${DateTime.now().millisecondsSinceEpoch}.jpg';
        _selectedFileSize = size;
      });

      _showMessage(
        'Đã chụp ảnh và chọn ảnh làm tài liệu.',
      );
    } catch (e) {
      _showMessage(
        'Không thể mở camera: $e',
      );
    }
  }

  // ============================================================
  // UPLOAD
  // ============================================================

  Future<void> _upload() async {
    if (_isUploading) return;

    if (!_formKey.currentState!.validate()) {
      return;
    }

    if (_selectedFile == null) {
      _showMessage(
        'Vui lòng chọn file hoặc chụp ảnh tài liệu.',
      );
      return;
    }

    if (!await _selectedFile!.exists()) {
      _showMessage(
        'File đã chọn không còn tồn tại.',
      );
      return;
    }

    final size = await _selectedFile!.length();

    if (size > _maxFileSize) {
      _showMessage(
        'File vượt quá giới hạn 50 MB.',
      );
      return;
    }

    setState(() {
      _isUploading = true;
    });

    try {
      await _documentApi.uploadDocument(
        file: _selectedFile!,
        tieuDe: _titleController.text.trim(),
        moTa: _descriptionController.text.trim(),
        maMonHoc:
            _parseOptionalInt(_subjectIdController.text),
        maLoaiTaiLieu:
            _parseOptionalInt(_typeIdController.text),
        namHoc:
            _schoolYearController.text.trim(),
        tenGiangVien:
            _teacherController.text.trim(),
        dangAnDanh: _anonymous,
      );

      if (!mounted) return;

      _showMessage(
        'Đăng tải thành công. '
        'Tài liệu đang chờ kiểm duyệt.',
      );

      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;

      _showMessage(
        e.toString().replaceFirst(
              'Exception: ',
              '',
            ),
      );
    } finally {
      if (!mounted) return;

      setState(() {
        _isUploading = false;
      });
    }
  }

  // ============================================================
  // PARSE ID
  // ============================================================

  int? _parseOptionalInt(String value) {
    final text = value.trim();

    if (text.isEmpty) {
      return null;
    }

    return int.tryParse(text);
  }

  // ============================================================
  // FORMAT DUNG LƯỢNG
  // ============================================================

  String _formatBytes(int bytes) {
    if (bytes < 1024) {
      return '$bytes B';
    }

    if (bytes < 1024 * 1024) {
      return '${(bytes / 1024).toStringAsFixed(1)} KB';
    }

    return '${(bytes / (1024 * 1024)).toStringAsFixed(2)} MB';
  }

  // ============================================================
  // MESSAGE
  // ============================================================

  void _showMessage(String message) {
    if (!mounted) return;

    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(message),
        ),
      );
  }

  // ============================================================
  // BUILD
  // ============================================================

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor:
          const Color(0xFFF5F9FC),

      appBar: AppBar(
        title: const Text(
          'Đăng tải tài liệu',
          style: TextStyle(
            fontWeight: FontWeight.bold,
          ),
        ),
        backgroundColor:
            const Color(0xFF0D47A1),
        foregroundColor: Colors.white,
        elevation: 0,
      ),

      body: Form(
        key: _formKey,

        child: ListView(
          padding: const EdgeInsets.all(16),

          children: [
            _buildFilePickerCard(),

            const SizedBox(height: 14),

            _buildMetadataCard(),

            const SizedBox(height: 14),

            _buildPrivacyCard(),

            const SizedBox(height: 20),

            SizedBox(
              height: 52,
              child: FilledButton.icon(
                onPressed:
                    _isUploading ? null : _upload,

                icon: _isUploading
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child:
                            CircularProgressIndicator(
                          strokeWidth: 2,
                        ),
                      )
                    : const Icon(
                        Icons.cloud_upload_outlined,
                      ),

                label: Text(
                  _isUploading
                      ? 'Đang upload...'
                      : 'Đăng tải tài liệu',
                ),
              ),
            ),

            const SizedBox(height: 12),

            const Text(
              'Tài liệu sau khi upload sẽ ở trạng thái '
              'chờ kiểm duyệt.',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: Colors.black54,
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ============================================================
  // FILE CARD
  // ============================================================

  Widget _buildFilePickerCard() {
    return Card(
      elevation: 0,

      shape: RoundedRectangleBorder(
        borderRadius:
            BorderRadius.circular(18),
      ),

      child: Padding(
        padding: const EdgeInsets.all(18),

        child: Column(
          crossAxisAlignment:
              CrossAxisAlignment.start,

          children: [
            const Text(
              'File tài liệu',
              style: TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.bold,
              ),
            ),

            const SizedBox(height: 6),

            const Text(
              'PDF, Word, PowerPoint, Excel, TXT '
              'hoặc hình ảnh • tối đa 50 MB',
            ),

            const SizedBox(height: 14),

            // --------------------------------------------------
            // FILE PICKER
            // --------------------------------------------------

            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed:
                        _isUploading
                            ? null
                            : _pickFile,

                    icon: const Icon(
                      Icons.folder_open,
                    ),

                    label: const Text(
                      'Chọn file',
                    ),

                    style:
                        OutlinedButton.styleFrom(
                      padding:
                          const EdgeInsets.symmetric(
                        vertical: 14,
                      ),
                    ),
                  ),
                ),

                const SizedBox(width: 10),

                // ------------------------------------------------
                // CAMERA
                // ------------------------------------------------

                Expanded(
                  child: OutlinedButton.icon(
                    onPressed:
                        _isUploading
                            ? null
                            : _takePhoto,

                    icon: const Icon(
                      Icons.camera_alt_outlined,
                    ),

                    label: const Text(
                      'Chụp ảnh',
                    ),

                    style:
                        OutlinedButton.styleFrom(
                      padding:
                          const EdgeInsets.symmetric(
                        vertical: 14,
                      ),
                    ),
                  ),
                ),
              ],
            ),

            const SizedBox(height: 14),

            // --------------------------------------------------
            // FILE ĐÃ CHỌN
            // --------------------------------------------------

            Container(
              width: double.infinity,

              padding:
                  const EdgeInsets.all(16),

              decoration: BoxDecoration(
                color:
                    const Color(0xFFEAF4FF),

                borderRadius:
                    BorderRadius.circular(14),

                border: Border.all(
                  color:
                      const Color(0xFF90CAF9),
                ),
              ),

              child: Column(
                children: [
                  const Icon(
                    Icons.insert_drive_file_outlined,
                    size: 42,
                    color:
                        Color(0xFF1565C0),
                  ),

                  const SizedBox(height: 8),

                  Text(
                    _selectedFileName ??
                        'Chưa chọn file',
                    textAlign:
                        TextAlign.center,

                    style: const TextStyle(
                      fontWeight:
                          FontWeight.w700,
                    ),
                  ),

                  if (_selectedFileSize !=
                      null) ...[
                    const SizedBox(height: 4),

                    Text(
                      _formatBytes(
                        _selectedFileSize!,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ============================================================
  // METADATA
  // ============================================================

  Widget _buildMetadataCard() {
    return Card(
      elevation: 0,

      shape: RoundedRectangleBorder(
        borderRadius:
            BorderRadius.circular(18),
      ),

      child: Padding(
        padding: const EdgeInsets.all(18),

        child: Column(
          children: [
            const Align(
              alignment:
                  Alignment.centerLeft,

              child: Text(
                'Thông tin tài liệu',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight:
                      FontWeight.bold,
                ),
              ),
            ),

            const SizedBox(height: 14),

            _field(
              controller:
                  _titleController,

              label: 'Tiêu đề *',

              icon: Icons.title,

              validator: (value) {
                if (value == null ||
                    value.trim().isEmpty) {
                  return 'Vui lòng nhập tiêu đề';
                }

                return null;
              },
            ),

            _field(
              controller:
                  _descriptionController,

              label: 'Mô tả',

              icon:
                  Icons.notes_outlined,

              maxLines: 3,
            ),

            _field(
              controller:
                  _subjectIdController,

              label: 'Mã môn học',

              icon:
                  Icons.menu_book_outlined,

              keyboardType:
                  TextInputType.number,
            ),

            _field(
              controller:
                  _typeIdController,

              label:
                  'Mã loại tài liệu',

              icon:
                  Icons.category_outlined,

              keyboardType:
                  TextInputType.number,
            ),

            _field(
              controller:
                  _schoolYearController,

              label: 'Năm học',

              icon:
                  Icons.calendar_today_outlined,
            ),

            _field(
              controller:
                  _teacherController,

              label:
                  'Tên giảng viên',

              icon:
                  Icons.school_outlined,
            ),
          ],
        ),
      ),
    );
  }

  // ============================================================
  // ANONYMOUS
  // ============================================================

  Widget _buildPrivacyCard() {
    return Card(
      elevation: 0,

      shape: RoundedRectangleBorder(
        borderRadius:
            BorderRadius.circular(18),
      ),

      child: SwitchListTile(
        value: _anonymous,

        onChanged:
            _isUploading
                ? null
                : (value) {
                    setState(() {
                      _anonymous =
                          value;
                    });
                  },

        title: const Text(
          'Đăng tài liệu ẩn danh',
          style: TextStyle(
            fontWeight:
                FontWeight.w700,
          ),
        ),

        subtitle: const Text(
          'Tên người đăng sẽ được ẩn '
          'khi hiển thị tài liệu.',
        ),

        secondary: const Icon(
          Icons.visibility_off_outlined,
        ),
      ),
    );
  }

  // ============================================================
  // FIELD
  // ============================================================

  Widget _field({
    required TextEditingController
        controller,

    required String label,

    required IconData icon,

    String? Function(String?)?
        validator,

    TextInputType? keyboardType,

    int maxLines = 1,
  }) {
    return Padding(
      padding:
          const EdgeInsets.only(
        bottom: 12,
      ),

      child: TextFormField(
        controller: controller,

        validator: validator,

        keyboardType:
            keyboardType,

        maxLines: maxLines,

        decoration:
            InputDecoration(
          labelText: label,

          prefixIcon:
              Icon(icon),

          border:
              OutlineInputBorder(
            borderRadius:
                BorderRadius.circular(
              14,
            ),
          ),
        ),
      ),
    );
  }
}