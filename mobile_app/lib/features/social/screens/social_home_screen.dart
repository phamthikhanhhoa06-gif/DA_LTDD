import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../models/document_model.dart';
import '../services/local_history_service.dart';
import '../services/social_api.dart';
import '../social_navigation.dart';
import '../social_theme.dart';
import '../widgets/document_card_widget.dart';

class SocialHomeScreen extends StatefulWidget {
  const SocialHomeScreen({super.key});

  @override
  State<SocialHomeScreen> createState() => _SocialHomeScreenState();
}

class _SocialHomeScreenState extends State<SocialHomeScreen> {
  final _api = SocialApi();
  final _local = LocalHistoryService();

  List<DocumentModel> _topDownloaded = [];
  List<DocumentModel> _topRated = [];
  List<DocumentModel> _newest = [];
  List<String> _recent = [];
  Set<int> _savedIds = {};
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });

    final recent = await _local.getRecentKeywords(limit: 8);
    final saved = await _local.getSavedIds();
    if (mounted) {
      setState(() {
        _recent = recent;
        _savedIds = saved;
      });
    }

    try {
      final results = await Future.wait([
        _api.searchDocuments(sort: 'most_downloaded', limit: 6),
        _api.searchDocuments(sort: 'top_rated', limit: 6),
        _api.searchDocuments(sort: 'newest', limit: 5),
      ]);
      if (!mounted) return;
      setState(() {
        _topDownloaded = results[0].items;
        _topRated = results[1].items.where((d) => d.soLuotDanhGia > 0).toList();
        _newest = results[2].items;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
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
  }

  Future<void> _openSearch({String? query, String? sort}) async {
    await SocialNavigation.openSearch(
      context,
      initialQuery: query,
      initialSort: sort,
    );
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final user = FirebaseAuth.instance.currentUser;
    final name = user?.displayName?.isNotEmpty == true
        ? user!.displayName!
        : (user?.email?.split('@').first ?? 'bạn');

    return Scaffold(
      backgroundColor: SocialColors.background,
      appBar: SocialAppBar(
        title: 'EduShare',
        subtitle: 'Trang chủ',
        actions: [
          IconButton(
            tooltip: 'Tài liệu đã lưu',
            onPressed: () async {
              await SocialNavigation.openSaved(context);
              _load();
            },
            icon: const Icon(
              Icons.bookmarks_outlined,
              color: SocialColors.primaryDark,
            ),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.only(bottom: 24),
          children: [
            _buildHero(name),
            _buildQuickActions(),
            if (_recent.isNotEmpty) _buildRecent(),
            if (_loading)
              const Padding(
                padding: EdgeInsets.all(40),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (_error != null)
              _buildError()
            else ...[
              _sectionHeader(
                'Tải nhiều nhất',
                Icons.local_fire_department_outlined,
                onMore: () => _openSearch(sort: 'most_downloaded'),
              ),
              _buildCarousel(_topDownloaded),
              if (_topRated.isNotEmpty) ...[
                _sectionHeader(
                  'Đánh giá cao',
                  Icons.star_border_rounded,
                  onMore: () => _openSearch(sort: 'top_rated'),
                ),
                _buildCarousel(_topRated),
              ],
              _sectionHeader(
                'Mới cập nhật',
                Icons.fiber_new_outlined,
                onMore: () => _openSearch(sort: 'newest'),
              ),
              if (_newest.isEmpty)
                const Padding(
                  padding: EdgeInsets.all(24),
                  child: Center(
                    child: Text(
                      'Chưa có tài liệu nào được duyệt',
                      style: TextStyle(color: SocialColors.textSecondary),
                    ),
                  ),
                ),
              ..._newest.map(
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
                  onRead: () => SocialNavigation.openDocumentDetail(
                    context,
                    doc.maTaiLieu,
                  ),
                  onDownload: () => SocialNavigation.openDocumentDetail(
                    context,
                    doc.maTaiLieu,
                  ),
                  onBookmark: () => _toggleSave(doc),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildHero(String name) {
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        gradient: SocialColors.headerGradient,
        borderRadius: BorderRadius.circular(SocialStyles.radius),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Xin chào, $name 👋',
            style: const TextStyle(
              color: Colors.white,
              fontSize: 20,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            'Hôm nay bạn muốn ôn môn gì?',
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.85),
              fontSize: 14,
            ),
          ),
          const SizedBox(height: 14),
          Material(
            color: Colors.white,
            borderRadius: BorderRadius.circular(12),
            child: InkWell(
              borderRadius: BorderRadius.circular(12),
              onTap: () => _openSearch(),
              child: const Padding(
                padding: EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                child: Row(
                  children: [
                    Icon(Icons.search, color: SocialColors.primary),
                    SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'Tìm tài liệu, môn học, giảng viên...',
                        style: TextStyle(color: SocialColors.textSecondary),
                      ),
                    ),
                    Icon(Icons.tune, color: SocialColors.primaryDark),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildQuickActions() {
    final actions = [
      (Icons.manage_search, 'Tìm kiếm', () => _openSearch()),
      (
        Icons.bookmarks_outlined,
        'Đã lưu',
        () async {
          await SocialNavigation.openSaved(context);
          _load();
        },
      ),
      (
        Icons.local_fire_department_outlined,
        'Tải nhiều',
        () => _openSearch(sort: 'most_downloaded'),
      ),
      (
        Icons.star_border_rounded,
        'Đánh giá cao',
        () => _openSearch(sort: 'top_rated'),
      ),
    ];
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
      child: Row(
        children: actions.map((a) {
          final (icon, label, onTap) = a;
          return Expanded(
            child: InkWell(
              borderRadius: BorderRadius.circular(12),
              onTap: onTap,
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Column(
                  children: [
                    Container(
                      width: 52,
                      height: 52,
                      decoration: SocialStyles.card(),
                      child: Icon(icon, color: SocialColors.primaryDark),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      label,
                      style: const TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w500,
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

  Widget _buildRecent() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      child: Wrap(
        spacing: 8,
        runSpacing: 8,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          const Icon(
            Icons.history,
            size: 18,
            color: SocialColors.textSecondary,
          ),
          ..._recent.map(
            (kw) => ActionChip(
              label: Text(kw),
              backgroundColor: Colors.white,
              side: const BorderSide(color: SocialColors.border),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(20),
              ),
              onPressed: () => _openSearch(query: kw),
            ),
          ),
        ],
      ),
    );
  }

  Widget _sectionHeader(String title, IconData icon, {VoidCallback? onMore}) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 20, 8, 10),
      child: Row(
        children: [
          Icon(icon, color: SocialColors.primaryDark),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              title,
              style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w700),
            ),
          ),
          if (onMore != null)
            TextButton(onPressed: onMore, child: const Text('Xem tất cả')),
        ],
      ),
    );
  }

  Widget _buildCarousel(List<DocumentModel> docs) {
    if (docs.isEmpty) {
      return const Padding(
        padding: EdgeInsets.symmetric(horizontal: 16),
        child: Text(
          'Chưa có dữ liệu',
          style: TextStyle(color: SocialColors.textSecondary),
        ),
      );
    }
    return SizedBox(
      height: 168,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemCount: docs.length,
        separatorBuilder: (_, __) => const SizedBox(width: 12),
        itemBuilder: (_, i) => _MiniDocCard(
          document: docs[i],
          rank: i + 1,
          onTap: () => SocialNavigation.openCommunity(
            context,
            docs[i].maTaiLieu,
            document: docs[i],
          ),
        ),
      ),
    );
  }

  Widget _buildError() {
    return Container(
      margin: const EdgeInsets.all(16),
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
          TextButton.icon(
            onPressed: _load,
            icon: const Icon(Icons.refresh),
            label: const Text('Thử lại'),
          ),
        ],
      ),
    );
  }
}

class _MiniDocCard extends StatelessWidget {
  final DocumentModel document;
  final int rank;
  final VoidCallback onTap;

  const _MiniDocCard({
    required this.document,
    required this.rank,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final d = document;
    return SizedBox(
      width: 220,
      child: Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(SocialStyles.radius),
        child: InkWell(
          borderRadius: BorderRadius.circular(SocialStyles.radius),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    CircleAvatar(
                      radius: 13,
                      backgroundColor: rank <= 3
                          ? SocialColors.primaryDark
                          : SocialColors.primarySoft,
                      child: Text(
                        '$rank',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: rank <= 3
                              ? Colors.white
                              : SocialColors.primaryDark,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    SocialTag(d.fileLabel),
                    const Spacer(),
                    if (d.tenLoai != null)
                      Flexible(
                        child: Text(
                          d.tenLoai!,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 11,
                            color: SocialColors.textSecondary,
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  d.tieuDe,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    height: 1.25,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  d.tenMonHoc ?? d.tenTruong ?? '',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 12.5,
                    color: SocialColors.textSecondary,
                  ),
                ),
                const Spacer(),
                Row(
                  children: [
                    const Icon(
                      Icons.star_rounded,
                      size: 16,
                      color: SocialColors.star,
                    ),
                    Text(
                      ' ${d.diemDanhGiaTb.toStringAsFixed(1)}',
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 13,
                      ),
                    ),
                    Text(
                      ' (${d.soLuotDanhGia})',
                      style: const TextStyle(
                        color: SocialColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                    const Spacer(),
                    const Icon(
                      Icons.download_rounded,
                      size: 16,
                      color: SocialColors.primary,
                    ),
                    Text(
                      ' ${compactNumber(d.luotTai)}',
                      style: const TextStyle(
                        color: SocialColors.primary,
                        fontWeight: FontWeight.w700,
                        fontSize: 13,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
