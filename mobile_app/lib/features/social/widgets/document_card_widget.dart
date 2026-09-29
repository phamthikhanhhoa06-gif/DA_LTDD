import 'package:flutter/material.dart';
import '../models/document_model.dart';

class DocumentCardWidget extends StatelessWidget {
  final DocumentModel document;
  final VoidCallback? onTap;

  const DocumentCardWidget({super.key, required this.document, this.onTap});

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      child: ListTile(
        onTap: onTap,
        leading: const Icon(Icons.description_outlined, size: 32),
        title: Text(document.tieuDe, maxLines: 2, overflow: TextOverflow.ellipsis),
        subtitle: Row(
          children: [
            const Icon(Icons.star, size: 14, color: Colors.amber),
            Text(' ${document.diemDanhGiaTb.toStringAsFixed(1)}'
                ' (${document.soLuotDanhGia})   '),
            const Icon(Icons.download, size: 14),
            Text(' ${document.luotTai}'),
          ],
        ),
        trailing: Text(document.namHoc ?? ''),
      ),
    );
  }
}
