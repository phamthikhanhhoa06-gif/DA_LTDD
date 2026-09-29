import 'package:flutter/material.dart';

/// Thanh tìm kiếm dùng chung cho SearchScreen / HomeScreen.
/// Khi người dùng chạm vào ô (chưa gõ gì) -> [onFocus] được gọi để
/// màn hình cha hiển thị danh sách "Tìm kiếm gần đây" lấy từ SQLite.
class SearchBarWidget extends StatefulWidget {
  final ValueChanged<String> onSubmitted;
  final VoidCallback? onFocus;

  const SearchBarWidget({
    super.key,
    required this.onSubmitted,
    this.onFocus,
  });

  @override
  State<SearchBarWidget> createState() => _SearchBarWidgetState();
}

class _SearchBarWidgetState extends State<SearchBarWidget> {
  final _controller = TextEditingController();
  final _focusNode = FocusNode();

  @override
  void initState() {
    super.initState();
    _focusNode.addListener(() {
      if (_focusNode.hasFocus && _controller.text.isEmpty) {
        widget.onFocus?.call();
      }
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    _focusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: _controller,
      focusNode: _focusNode,
      textInputAction: TextInputAction.search,
      decoration: const InputDecoration(
        hintText: 'Tìm kiếm tài liệu...',
        prefixIcon: Icon(Icons.search),
        border: OutlineInputBorder(),
      ),
      onSubmitted: (value) {
        if (value.trim().isNotEmpty) {
          widget.onSubmitted(value.trim());
        }
      },
    );
  }
}
