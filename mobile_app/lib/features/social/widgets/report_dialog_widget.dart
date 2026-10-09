import 'package:flutter/material.dart';

import '../models/report_model.dart';
import '../services/social_api.dart';

Future<void> showReportDialog({
  required BuildContext context,
  required String loaiDoiTuong,
  int? maTaiLieu,
  int? maBinhLuan,
}) async {
  final formKey = GlobalKey<FormState>();
  final lyDoController = TextEditingController();
  final moTaController = TextEditingController();
  final socialApi = SocialApi();
  bool isSubmitting = false;

  await showDialog(
    context: context,
    builder: (dialogContext) => StatefulBuilder(
      builder: (context, setState) => AlertDialog(
        title: const Text('Báo cáo vi phạm'),
        content: Form(
          key: formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                controller: lyDoController,
                decoration: const InputDecoration(
                  labelText: 'Lý do chính (bắt buộc)',
                  hintText: 'Ví dụ: Nội dung phản cảm, vi phạm bản quyền...',
                ),
                validator: (value) {
                  if (value == null || value.trim().isEmpty) {
                    return 'Vui lòng nhập lý do báo cáo';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: moTaController,
                decoration: const InputDecoration(
                  labelText: 'Mô tả chi tiết (không bắt buộc)',
                  alignLabelWithHint: true,
                ),
                maxLines: 3,
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: isSubmitting ? null : () => Navigator.pop(dialogContext),
            child: const Text('Hủy'),
          ),
          ElevatedButton(
            onPressed: isSubmitting
                ? null
                : () async {
                    if (!formKey.currentState!.validate()) return;

                    setState(() => isSubmitting = true);

                    try {
                      await socialApi.postReport(ReportModel(
                        loaiDoiTuong: loaiDoiTuong,
                        maTaiLieu: maTaiLieu,
                        maBinhLuan: maBinhLuan,
                        lyDoChinh: lyDoController.text.trim(),
                        moTaChiTiet: moTaController.text.trim().isEmpty
                            ? null
                            : moTaController.text.trim(),
                      ));

                      if (dialogContext.mounted) {
                        Navigator.pop(dialogContext);
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text('Đã gửi báo cáo vi phạm'),
                            backgroundColor: Colors.green,
                          ),
                        );
                      }
                    } catch (e) {
                      if (dialogContext.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(
                              e.toString().replaceFirst('Exception: ', ''),
                            ),
                            backgroundColor: Colors.red,
                          ),
                        );
                      }
                    } finally {
                      setState(() => isSubmitting = false);
                    }
                  },
            child: isSubmitting
                ? const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Text('Gửi báo cáo'),
          ),
        ],
      ),
    ),
  );

  // Dọn dẹp tài nguyên sau khi đóng dialog
  lyDoController.dispose();
  moTaController.dispose();
}