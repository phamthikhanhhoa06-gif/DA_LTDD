import 'package:flutter/material.dart';
import '../models/report_model.dart';
import '../services/social_service.dart';

/// Dialog "Báo cáo vi phạm" dùng chung cho tài liệu (loaiDoiTuong = 'tai_lieu')
/// và bình luận (loaiDoiTuong = 'binh_luan'). Gọi từ nút "..." trên
/// DocumentCardWidget hoặc trên từng bình luận.
Future<void> showReportDialog({
  required BuildContext context,
  required String loaiDoiTuong,
  int? maTaiLieu,
  int? maBinhLuan,
}) async {
  final lyDoController = TextEditingController();
  final moTaController = TextEditingController();
  final socialService = SocialService();
  bool isSubmitting = false;

  await showDialog(
    context: context,
    builder: (context) => StatefulBuilder(
      builder: (context, setState) => AlertDialog(
        title: const Text('Báo cáo vi phạm'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: lyDoController,
              decoration: const InputDecoration(labelText: 'Lý do chính (bắt buộc)'),
            ),
            TextField(
              controller: moTaController,
              decoration: const InputDecoration(labelText: 'Mô tả chi tiết (không bắt buộc)'),
              maxLines: 3,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Hủy'),
          ),
          ElevatedButton(
            onPressed: isSubmitting
                ? null
                : () async {
                    if (lyDoController.text.trim().isEmpty) return;
                    setState(() => isSubmitting = true);
                    try {
                      await socialService.postReport(ReportModel(
                        loaiDoiTuong: loaiDoiTuong,
                        maTaiLieu: maTaiLieu,
                        maBinhLuan: maBinhLuan,
                        lyDoChinh: lyDoController.text.trim(),
                        moTaChiTiet: moTaController.text.trim().isEmpty
                            ? null
                            : moTaController.text.trim(),
                      ));
                      if (context.mounted) {
                        Navigator.pop(context);
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(content: Text('Đã gửi báo cáo vi phạm')),
                        );
                      }
                    } catch (e) {
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Lỗi: $e')),
                        );
                      }
                    } finally {
                      setState(() => isSubmitting = false);
                    }
                  },
            child: isSubmitting
                ? const SizedBox(
                    width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                : const Text('Gửi báo cáo'),
          ),
        ],
      ),
    ),
  );
}
