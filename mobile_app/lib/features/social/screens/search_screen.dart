import 'package:flutter/material.dart';

import '../../../core/api_client.dart';
import '../models/category_item.dart';
import '../models/document_model.dart';
import '../services/local_history_service.dart';
import '../services/social_api.dart';
import '../social_navigation.dart';
import '../social_theme.dart';
import '../widgets/document_card_widget.dart';
import '../widgets/filter_sheet_widget.dart';
import '../widgets/search_bar_widget.dart';

class SearchScreen extends StatefulWidget {
  final String? initialQuery;
  final String? initialSort;

  const SearchScreen({super.key, this.initialQuery, this.initialSort});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  static const _sorts = {
    'newest': 'Mới nhất',
    'most_downloaded': 'Tải nhiều nhất',
    'top_rated': 'Đánh giá cao',
  };

  final _api = SocialApi();
  final _local = LocalHistoryService();
  final _queryController = TextEditingController();
  final _scroll = ScrollController();

  CategoryBundle _categories = const CategoryBundle();
  SearchFilter _filter = const SearchFilter();
  List<String> _recent = [];
  Set<int> _savedIds = {};

  List<DocumentModel> _results = [];
  int _page = 1;
  int _total = 0;
  bool _hasMore = false;
  bool _loading = false;
  bool _loadingMore = false;
  String? _error;
  String _lastQuery = '';

  @override
  void initState() {
    super.initState();
    _queryController.text = widget.initialQuery ?? '';
    if (widget.initialSort != null && _sorts.containsKey(widget.initialSort)) {
      _filter = _filter.copyWith(sort: widget.initialSort);
    }
    _scroll.addListener(_onScroll);
    _bootstrap();
  }

  @override
  void dispose() {
    _queryController.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _bootstrap() async {
    // 1) Đọc SQLite trước: hiện ngay lịch sử + bộ lọc, không chờ mạng
    try {
      await Future.wait([
        _loadRecent(),
        _loadCachedCategories(),
        _loadSavedIds(),
      ]);
    } catch (_) {
      // SQLite lỗi/không khả dụng: vẫn tiếp tục tìm kiếm qua API
    }
    // 2) Gọi tìm kiếm (từ khóa rỗng → danh sách theo sắp xếp mặc định)
    _search(_queryController.text, saveHistory: false);
    // 3) Làm mới danh mục từ API rồi ghi đè cache
    _refreshCategories();
  }

  Future<void> _loadRecent() async {
    final r = await _local.getRecentKeywords();
    if (mounted) setState(() => _recent = r);
  }

  Future<void> _loadSavedIds() async {
    final ids = await _local.getSavedIds();
    if (mounted) setState(() => _savedIds = ids);
  }

  Future<void> _loadCachedCategories() async {
    final cached = await _local.getCachedBundle();
    if (mounted && !cached.isEmpty) setState(() => _categories = cached);
  }

  Future<void> _refreshCategories() async {
    try {
      final fresh = await _api.getCategories();
      await _local.cacheBundle(fresh);
      if (mounted) setState(() => _categories = fresh);
    } catch (_) {
      // Mất mạng: giữ nguyên dữ liệu cache
    }
  }

  void _onScroll() {
    if (_scroll.position.pixels > _scroll.position.maxScrollExtent - 300)
      _loadMore();
  }

  Future<void> _search(String query, {bool saveHistory = true}) async {
    final q = query.trim();
    setState(() {
      _loading = true;
      _error = null;
      _lastQuery = q;
      _page = 1;
    });

    if (saveHistory && q.isNotEmpty) {
      await _local.saveSearchKeyword(q);
      _loadRecent();
    }

    try {
      final r = await _fetch(page: 1);
      if (!mounted) return;
      setState(() {
        _results = r.items;
        _total = r.total;
        _hasMore = r.hasMore;
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (e) {
      if (mounted) setState(() => _error = 'Không tìm được kết quả: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadMore() async {
    if (_loading || _loadingMore || !_hasMore) return;
    setState(() => _loadingMore = true);
    try {
      final r = await _fetch(page: _page + 1);
      if (!mounted) return;
      setState(() {
        _page = r.page;
        _results.addAll(r.items);
        _hasMore = r.hasMore;
      });
    } catch (_) {
      // giữ trang hiện tại
    } finally {
      if (mounted) setState(() => _loadingMore = false);
    }
  }

  Future<SearchResult> _fetch({required int page}) {
    return _api.searchDocuments(
      query: _lastQuery,
      maTruong: _filter.truong?.maMuc,
      maMonHoc: _filter.monHoc?.maMuc,
      maLoai: _filter.loai?.maMuc,
      namHoc: _filter.namHoc,
      sort: _filter.sort,
      page: page,
    );
  }

  Future<void> _openFilter() async {
    final result = await showFilterSheet(
      context: context,
      categories: _categories,
      current: _filter,
    );
    if (result == null) return;
    setState(() => _filter = result);
    _search(_queryController.text, saveHistory: false);
  }

  void _changeSort(String sort) {
    if (sort == _filter.sort) return;
    setState(() => _filter = _filter.copyWith(sort: sort));
    _search(_lastQuery, saveHistory: false);
  }

  Future<void> _toggleSave(DocumentModel doc) async {
    final saved = await _local.toggleSaved(doc);
    if (!mounted) return;
    setState(() {
      if (saved) {
        _savedIds.add(doc.maTaiLieu);
      } else {
        _savedIds.remove(doc.maTaiLieu);
      }
    });
    ScaffoldMessenger.of(context).hideCurrentSnackBar();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          saved ? 'Đã lưu vào "Tài liệu đã lưu" (SQLite)' : 'Đã bỏ lưu',
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: SocialColors.background,
      appBar: SocialAppBar(
        title: 'EduShare',
        subtitle: 'Tìm kiếm',
        actions: [
          IconButton(
            tooltip: 'Tài liệu đã lưu',
            onPressed: () async {
              await SocialNavigation.openSaved(context);
              _loadSavedIds();
            },
            icon: const Icon(
              Icons.bookmarks_outlined,
              color: SocialColors.primaryDark,
            ),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => _search(_lastQuery, saveHistory: false),
        child: ListView(
          controller: _scroll,
          padding: const EdgeInsets.only(bottom: 24),
          children: [
            const Padding(
              padding: EdgeInsets.fromLTRB(16, 12, 16, 0),
              child: SocialHeaderBanner(
                badge: 'QUY TRÌNH 5',
                trailingBadge: 'Offline SQLite + FTS5',
                title: 'Tìm kiếm & Lọc tài liệu',
                subtitle:
                    'Đồng bộ chỉ mục cục bộ & truy xuất tức thì độ trễ < 8ms',
                footerTags: ['▣ LICH_SU_TIM_KIEM_LOCAL', '⟳ CACHE_DANH_MUC'],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
              child: SearchBarWidget(
                controller: _queryController,
                activeFilters: _filter.activeCount,
                onSubmitted: (q) => _search(q),
                onFilterTap: _openFilter,
                onFocus: _loadRecent,
                onCleared: () => _search('', saveHistory: false),
              ),
            ),
            _buildRecent(),
            _buildFilterRow(),
            _buildSortTabs(),
            _buildResultHeader(),
            ..._buildResults(),
            _buildFooterInfo(),
          ],
        ),
      ),
    );
  }

  Widget _buildRecent() {
    if (_recent.isEmpty) return const SizedBox(height: 4);
    return Padding(
      padding: const EdgeInsets.only(top: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: [
                const Icon(
                  Icons.history,
                  size: 18,
                  color: SocialColors.primaryDark,
                ),
                const SizedBox(width: 6),
                const Flexible(
                  child: Text(
                    'LỊCH SỬ TÌM KIẾM GẦN ĐÂY',
                    overflow: TextOverflow.ellipsis,
                    style: SocialStyles.sectionTitle,
                  ),
                ),
                const SizedBox(width: 6),
                const SocialTag('Local DB'),
                const Spacer(),
                TextButton(
                  onPressed: () async {
                    await _local.clearAllKeywords();
                    _loadRecent();
                  },
                  style: TextButton.styleFrom(
                    foregroundColor: SocialColors.danger,
                  ),
                  child: const Text('Xóa tất cả'),
                ),
              ],
            ),
          ),
          SizedBox(
            height: 44,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: _recent.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (_, i) {
                final kw = _recent[i];
                return InputChip(
                  avatar: const Icon(Icons.search, size: 16),
                  label: Text(kw),
                  backgroundColor: Colors.white,
                  side: const BorderSide(color: SocialColors.border),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(22),
                  ),
                  onPressed: () {
                    _queryController.text = kw;
                    _search(kw);
                  },
                  onDeleted: () async {
                    await _local.deleteKeyword(kw);
                    _loadRecent();
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFilterRow() {
    final f = _filter;
    final chips = <Widget>[
      _filterChip(
        icon: Icons.account_balance_outlined,
        label: 'TRƯỜNG',
        value: f.truong?.tenMuc,
        onClear: () =>
            _applyFilter(f.copyWith(clearTruong: true, clearMonHoc: true)),
      ),
      _filterChip(
        icon: Icons.menu_book_outlined,
        label: 'MÔN',
        value: f.monHoc?.tenMuc,
        onClear: () => _applyFilter(f.copyWith(clearMonHoc: true)),
      ),
      _filterChip(
        icon: Icons.category_outlined,
        label: 'LOẠI',
        value: f.loai?.tenMuc,
        onClear: () => _applyFilter(f.copyWith(clearLoai: true)),
      ),
      _filterChip(
        icon: Icons.calendar_month_outlined,
        label: 'NĂM',
        value: f.namHoc,
        onClear: () => _applyFilter(f.copyWith(clearNamHoc: true)),
      ),
    ];

    return Padding(
      padding: const EdgeInsets.only(top: 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: [
                const Icon(
                  Icons.tune,
                  size: 18,
                  color: SocialColors.primaryDark,
                ),
                const SizedBox(width: 6),
                const Text('BỘ LỌC TỨC THÌ', style: SocialStyles.sectionTitle),
                const SizedBox(width: 6),
                SocialTag(_categories.fromCache ? 'CACHE_DANH_MUC' : 'ONLINE'),
                const Spacer(),
                Text(
                  '${f.activeCount} áp dụng',
                  style: SocialStyles.monoLabel.copyWith(
                    color: SocialColors.primary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          SizedBox(
            height: 42,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: chips.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (_, i) => chips[i],
            ),
          ),
        ],
      ),
    );
  }

  void _applyFilter(SearchFilter f) {
    setState(() => _filter = f);
    _search(_lastQuery, saveHistory: false);
  }

  Widget _filterChip({
    required IconData icon,
    required String label,
    required String? value,
    required VoidCallback onClear,
  }) {
    final active = value != null;
    return Material(
      color: active ? SocialColors.primary : SocialColors.primarySoft,
      borderRadius: BorderRadius.circular(10),
      child: InkWell(
        borderRadius: BorderRadius.circular(10),
        onTap: active ? onClear : _openFilter,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                size: 18,
                color: active ? Colors.white : SocialColors.primaryDark,
              ),
              const SizedBox(width: 6),
              Text(
                '$label: ',
                style: TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 11,
                  color: active ? Colors.white70 : SocialColors.mono,
                ),
              ),
              Text(
                value ?? 'Tất cả',
                style: TextStyle(
                  fontWeight: FontWeight.w600,
                  color: active ? Colors.white : SocialColors.primaryDark,
                ),
              ),
              const SizedBox(width: 4),
              Icon(
                active ? Icons.close : Icons.arrow_drop_down,
                size: 18,
                color: active ? Colors.white : SocialColors.primaryDark,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSortTabs() {
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 14, 16, 0),
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: SocialColors.primarySoft,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: _sorts.entries.map((e) {
          final selected = _filter.sort == e.key;
          return Expanded(
            child: GestureDetector(
              onTap: () => _changeSort(e.key),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                padding: const EdgeInsets.symmetric(vertical: 10),
                decoration: BoxDecoration(
                  color: selected ? Colors.white : Colors.transparent,
                  borderRadius: BorderRadius.circular(9),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    if (selected) ...[
                      const Icon(
                        Icons.star_border_rounded,
                        size: 16,
                        color: SocialColors.star,
                      ),
                      const SizedBox(width: 3),
                    ],
                    Flexible(
                      child: Text(
                        e.value,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 13.5,
                          fontWeight: selected
                              ? FontWeight.w700
                              : FontWeight.w500,
                          color: selected
                              ? SocialColors.primaryDark
                              : SocialColors.textSecondary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildResultHeader() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 18, 16, 12),
      child: Row(
        children: [
          Expanded(
            child: Text(
              _lastQuery.isEmpty ? 'Tài liệu nổi bật' : 'Kết quả tìm kiếm',
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
            ),
          ),
          SocialTag('$_total tài liệu'),
          const SizedBox(width: 8),
          const Icon(Icons.circle, size: 8, color: SocialColors.success),
          const SizedBox(width: 4),
          const Text('Đã duyệt', style: SocialStyles.monoLabel),
        ],
      ),
    );
  }

  List<Widget> _buildResults() {
    if (_loading) {
      return const [
        Padding(
          padding: EdgeInsets.all(40),
          child: Center(child: CircularProgressIndicator()),
        ),
      ];
    }
    if (_error != null) {
      return [
        Container(
          margin: const EdgeInsets.symmetric(horizontal: 16),
          padding: const EdgeInsets.all(16),
          decoration: SocialStyles.card(),
          child: Column(
            children: [
              const Icon(
                Icons.wifi_off_rounded,
                size: 40,
                color: SocialColors.textSecondary,
              ),
              const SizedBox(height: 8),
              Text(
                _error!,
                textAlign: TextAlign.center,
                style: const TextStyle(color: SocialColors.danger),
              ),
              const SizedBox(height: 4),
              const Text(
                'Lịch sử tìm kiếm & bộ lọc vẫn dùng được từ SQLite.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: SocialColors.textSecondary,
                  fontSize: 12.5,
                ),
              ),
              TextButton.icon(
                onPressed: () => _search(_lastQuery, saveHistory: false),
                icon: const Icon(Icons.refresh),
                label: const Text('Thử lại'),
              ),
            ],
          ),
        ),
      ];
    }
    if (_results.isEmpty) {
      return const [
        Padding(
          padding: EdgeInsets.all(40),
          child: Column(
            children: [
              Icon(
                Icons.search_off_rounded,
                size: 48,
                color: SocialColors.textSecondary,
              ),
              SizedBox(height: 8),
              Text(
                'Không tìm thấy tài liệu phù hợp',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
              Text(
                'Thử từ khóa khác hoặc bỏ bớt bộ lọc',
                style: TextStyle(
                  color: SocialColors.textSecondary,
                  fontSize: 13,
                ),
              ),
            ],
          ),
        ),
      ];
    }
    return [
      ..._results.map(
        (doc) => DocumentCardWidget(
          document: doc,
          isSaved: _savedIds.contains(doc.maTaiLieu),
          onTap: () => SocialNavigation.openCommunity(
            context,
            doc.maTaiLieu,
            document: doc,
          ),
          onRatingTap: () => SocialNavigation.openCommunity(
            context,
            doc.maTaiLieu,
            document: doc,
          ),
          onRead: () =>
              SocialNavigation.openDocumentDetail(context, doc.maTaiLieu),
          onDownload: () =>
              SocialNavigation.openDocumentDetail(context, doc.maTaiLieu),
          onBookmark: () => _toggleSave(doc),
        ),
      ),
      if (_loadingMore)
        const Padding(
          padding: EdgeInsets.all(16),
          child: Center(child: CircularProgressIndicator()),
        ),
    ];
  }

  Widget _buildFooterInfo() {
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: SocialColors.primarySoft,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          const Icon(Icons.speed, size: 20, color: SocialColors.primaryDark),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'SQLite: ${_recent.length} từ khóa gần đây • ${_categories.monHoc.length} môn học trong cache',
              style: SocialStyles.monoLabel,
            ),
          ),
          Icon(
            Icons.circle,
            size: 8,
            color: _categories.fromCache
                ? SocialColors.star
                : SocialColors.success,
          ),
          const SizedBox(width: 4),
          Text(
            _categories.fromCache ? 'Local cache' : 'Đã đồng bộ',
            style: SocialStyles.monoLabel.copyWith(color: SocialColors.success),
          ),
        ],
      ),
    );
  }
}
