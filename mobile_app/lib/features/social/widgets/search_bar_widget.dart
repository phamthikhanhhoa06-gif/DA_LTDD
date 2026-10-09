
import 'package:flutter/material.dart';

import '../social_theme.dart';

/// Thanh tìm kiếm theo thiết kế sr5: [icon lọc] [ô nhập] [x] [nút Lọc].
class SearchBarWidget extends StatefulWidget {
  final ValueChanged<String> onSubmitted;
  final VoidCallback? onFocus;
  final VoidCallback? onFilterTap;
  final VoidCallback? onCleared;
  final TextEditingController? controller;
  final int activeFilters;

  const SearchBarWidget({
    super.key,
    required this.onSubmitted,
    this.onFocus,
    this.onFilterTap,
    this.onCleared,
    this.controller,
    this.activeFilters = 0,
  });

  @override
  State<SearchBarWidget> createState() => _SearchBarWidgetState();
}

class _SearchBarWidgetState extends State<SearchBarWidget> {
  late final TextEditingController _controller = widget.controller ?? TextEditingController();
  final _focusNode = FocusNode();

  @override
  void initState() {
    super.initState();
    _focusNode.addListener(() {
      if (_focusNode.hasFocus) widget.onFocus?.call();
    });
    _controller.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    if (widget.controller == null) _controller.dispose();
    _focusNode.dispose();
    super.dispose();
  }

  void _submit() {
    _focusNode.unfocus();
    widget.onSubmitted(_controller.text.trim());
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(6),
      decoration: SocialStyles.card(),
      child: Row(
        children: [
          InkWell(
            onTap: widget.onFilterTap,
            borderRadius: BorderRadius.circular(12),
            child: Badge(
              isLabelVisible: widget.activeFilters > 0,
              label: Text('${widget.activeFilters}'),
              backgroundColor: SocialColors.primary,
              child: Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(
                  color: SocialColors.primarySoft,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(Icons.manage_search, color: SocialColors.primaryDark),
              ),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: TextField(
              controller: _controller,
              focusNode: _focusNode,
              textInputAction: TextInputAction.search,
              style: const TextStyle(fontSize: 16),
              decoration: const InputDecoration(
                hintText: 'Tìm tài liệu, môn học, giảng viên...',
                border: InputBorder.none,
                isDense: true,
              ),
              onSubmitted: (_) => _submit(),
            ),
          ),
          if (_controller.text.isNotEmpty)
            IconButton(
              tooltip: 'Xóa',
              icon: const Icon(Icons.close, color: SocialColors.textSecondary),
              onPressed: () {
                _controller.clear();
                widget.onCleared?.call();
                _focusNode.requestFocus();
              },
            ),
          FilledButton.icon(
            onPressed: _submit,
            style: FilledButton.styleFrom(
              backgroundColor: SocialColors.primary,
              minimumSize: const Size(0, 46),
              padding: const EdgeInsets.symmetric(horizontal: 16),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            ),
            icon: const Icon(Icons.search, size: 20),
            label: const Text('Lọc', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
          ),
        ],
      ),
    );
  }
}
