import 'package:flutter/material.dart';

import '../models/category_item.dart';
import '../social_theme.dart';

/// Bottom sheet chọn bộ lọc: Trường, Môn học, Loại tài liệu, Năm học.
/// Danh mục lấy từ SQLite CACHE_DANH_MUC (hoặc API khi có mạng).
Future<SearchFilter?> showFilterSheet({
  required BuildContext context,
  required CategoryBundle categories,
  required SearchFilter current,
}) {
  return showModalBottomSheet<SearchFilter>(
    context: context,
    isScrollControlled: true,
    backgroundColor: SocialColors.background,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
    builder: (_) => _FilterSheet(categories: categories, current: current),
  );
}

class _FilterSheet extends StatefulWidget {
  final CategoryBundle categories;
  final SearchFilter current;
  const _FilterSheet({required this.categories, required this.current});

  @override
  State<_FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends State<_FilterSheet> {
  late SearchFilter _filter = widget.current;
  late final TextEditingController _namHoc = TextEditingController(text: widget.current.namHoc ?? '');

  static final List<String> _namHocGoiY = () {
    final y = DateTime.now().year;
    return List.generate(5, (i) => '${y - i - 1}-${y - i}');
  }();

  @override
  void dispose() {
    _namHoc.dispose();
    super.dispose();
  }

  List<CategoryItem> get _monHocTheoTruong {
    final t = _filter.truong;
    if (t == null) return widget.categories.monHoc;
    return widget.categories.monHoc.where((m) => m.maTruong == null || m.maTruong == t.maMuc).toList();
  }

  @override
  Widget build(BuildContext context) {
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.75,
      maxChildSize: 0.92,
      builder: (context, scrollController) => Column(
        children: [
          const SizedBox(height: 10),
          Container(
            width: 40,
            height: 4,
            decoration: BoxDecoration(color: SocialColors.border, borderRadius: BorderRadius.circular(2)),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 12, 4),
            child: Row(
              children: [
                const Icon(Icons.tune, color: SocialColors.primaryDark),
                const SizedBox(width: 8),
                const Text('BỘ LỌC TỨC THÌ', style: SocialStyles.sectionTitle),
                const SizedBox(width: 8),
                SocialTag(widget.categories.fromCache ? 'CACHE_DANH_MUC' : 'ONLINE'),
                const Spacer(),
                TextButton(
                  onPressed: () => setState(() {
                    _filter = SearchFilter(sort: _filter.sort);
                    _namHoc.clear();
                  }),
                  child: const Text('Xóa lọc', style: TextStyle(color: SocialColors.danger)),
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView(
              controller: scrollController,
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
              children: [
                if (widget.categories.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 12),
                    child: Text(
                      'Chưa có danh mục trong bộ nhớ máy. Hãy kết nối mạng để tải danh mục lần đầu.',
                      style: TextStyle(color: SocialColors.textSecondary),
                    ),
                  ),
                _section(
                  icon: Icons.account_balance_outlined,
                  title: 'Trường',
                  items: widget.categories.truong,
                  selected: _filter.truong,
                  onSelected: (v) => setState(() {
                    _filter = v == null
                        ? _filter.copyWith(clearTruong: true)
                        : _filter.copyWith(truong: v, clearMonHoc: true);
                  }),
                ),
                _section(
                  icon: Icons.menu_book_outlined,
                  title: 'Môn học',
                  items: _monHocTheoTruong,
                  selected: _filter.monHoc,
                  onSelected: (v) => setState(() {
                    _filter = v == null ? _filter.copyWith(clearMonHoc: true) : _filter.copyWith(monHoc: v);
                  }),
                ),
                _section(
                  icon: Icons.category_outlined,
                  title: 'Loại tài liệu',
                  items: widget.categories.loaiTaiLieu,
                  selected: _filter.loai,
                  onSelected: (v) => setState(() {
                    _filter = v == null ? _filter.copyWith(clearLoai: true) : _filter.copyWith(loai: v);
                  }),
                ),
                const SizedBox(height: 8),
                const _Label(icon: Icons.calendar_month_outlined, text: 'Năm học'),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: _namHocGoiY.map((n) {
                    final selected = _filter.namHoc == n;
                    return ChoiceChip(
                      label: Text(n),
                      selected: selected,
                      selectedColor: SocialColors.primary,
                      labelStyle: TextStyle(color: selected ? Colors.white : SocialColors.textPrimary),
                      onSelected: (on) => setState(() {
                        _namHoc.text = on ? n : '';
                        _filter = on ? _filter.copyWith(namHoc: n) : _filter.copyWith(clearNamHoc: true);
                      }),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _namHoc,
                  decoration: SocialStyles.input('Hoặc nhập năm học, ví dụ 2023-2024'),
                  onChanged: (v) => setState(() {
                    _filter = v.trim().isEmpty
                        ? _filter.copyWith(clearNamHoc: true)
                        : _filter.copyWith(namHoc: v.trim());
                  }),
                ),
              ],
            ),
          ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
              child: SizedBox(
                width: double.infinity,
                height: 50,
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(
                    backgroundColor: SocialColors.primaryDark,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: () => Navigator.pop(context, _filter),
                  icon: const Icon(Icons.check),
                  label: Text('Áp dụng (${_filter.activeCount} bộ lọc)'),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _section({
    required IconData icon,
    required String title,
    required List<CategoryItem> items,
    required CategoryItem? selected,
    required ValueChanged<CategoryItem?> onSelected,
  }) {
    if (items.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 8, bottom: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _Label(icon: icon, text: title),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: items.map((item) {
              final isSelected = selected?.maMuc == item.maMuc;
              return ChoiceChip(
                label: Text(item.tenMuc),
                selected: isSelected,
                selectedColor: SocialColors.primary,
                backgroundColor: Colors.white,
                side: const BorderSide(color: SocialColors.border),
                labelStyle: TextStyle(color: isSelected ? Colors.white : SocialColors.textPrimary),
                showCheckmark: isSelected,
                checkmarkColor: Colors.white,
                onSelected: (on) => onSelected(on ? item : null),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }
}

class _Label extends StatelessWidget {
  final IconData icon;
  final String text;
  const _Label({required this.icon, required this.text});

  @override
  Widget build(BuildContext context) => Row(
        children: [
          Icon(icon, size: 18, color: SocialColors.primaryDark),
          const SizedBox(width: 6),
          Text(text, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
        ],
      );
}
