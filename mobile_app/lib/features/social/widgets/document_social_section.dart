import 'package:flutter/material.dart';

import '../social_navigation.dart';
import '../social_theme.dart';
import 'comment_section_widget.dart';
import 'rating_section_widget.dart';

class DocumentSocialSection extends StatelessWidget {
  final int maTaiLieu;
  final VoidCallback? onRated;
  final bool showReportButton;

  const DocumentSocialSection({
    super.key,
    required this.maTaiLieu,
    this.onRated,
    this.showReportButton = true,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        RatingSectionWidget(maTaiLieu: maTaiLieu, onRated: onRated),
        const SizedBox(height: 16),
        CommentSectionWidget(maTaiLieu: maTaiLieu),
        if (showReportButton) ...[
          const SizedBox(height: 12),
          OutlinedButton.icon(
            onPressed: () => SocialNavigation.openReport(context, maTaiLieu),
            style: OutlinedButton.styleFrom(
              foregroundColor: SocialColors.danger,
              side: const BorderSide(color: SocialColors.dangerBorder),
              minimumSize: const Size.fromHeight(48),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            icon: const Icon(Icons.flag_outlined),
            label: const Text('Báo cáo tài liệu vi phạm'),
          ),
        ],
      ],
    );
  }
}
