import 'json_utils.dart';

/// 1 mục danh mục dùng cho bộ lọc (trường / môn học / loại tài liệu).
/// Được cache vào SQLite bảng CACHE_DANH_MUC.
class CategoryItem {
  final String loai; // 'truong' | 'mon_hoc' | 'loai_tai_lieu'
  final int maMuc;
  final String tenMuc;
  final int? maTruong;

  const CategoryItem({
    required this.loai,
    required this.maMuc,
    required this.tenMuc,
    this.maTruong,
  });

  factory CategoryItem.fromJson(String loai, Map<String, dynamic> json) =>
      CategoryItem(
        loai: loai,
        maMuc: jsonInt(json['ma_muc']) ?? 0,
        tenMuc: json['ten_muc']?.toString() ?? '',
        maTruong: jsonInt(json['ma_truong']),
      );

  Map<String, dynamic> toCacheJson() => {
    'ma_muc': maMuc,
    'ten_muc': tenMuc,
    'ma_truong': maTruong,
  };
}

class CategoryBundle {
  final List<CategoryItem> truong;
  final List<CategoryItem> monHoc;
  final List<CategoryItem> loaiTaiLieu;
  final bool fromCache;

  const CategoryBundle({
    this.truong = const [],
    this.monHoc = const [],
    this.loaiTaiLieu = const [],
    this.fromCache = false,
  });

  bool get isEmpty => truong.isEmpty && monHoc.isEmpty && loaiTaiLieu.isEmpty;
}

/// Bộ lọc tìm kiếm hiện tại
class SearchFilter {
  final CategoryItem? truong;
  final CategoryItem? monHoc;
  final CategoryItem? loai;
  final String? namHoc;
  final String sort; // newest | most_downloaded | top_rated

  const SearchFilter({
    this.truong,
    this.monHoc,
    this.loai,
    this.namHoc,
    this.sort = 'most_downloaded',
  });

  int get activeCount =>
      [truong, monHoc, loai, namHoc].where((e) => e != null).length;

  SearchFilter copyWith({
    CategoryItem? truong,
    CategoryItem? monHoc,
    CategoryItem? loai,
    String? namHoc,
    String? sort,
    bool clearTruong = false,
    bool clearMonHoc = false,
    bool clearLoai = false,
    bool clearNamHoc = false,
  }) {
    return SearchFilter(
      truong: clearTruong ? null : (truong ?? this.truong),
      monHoc: clearMonHoc ? null : (monHoc ?? this.monHoc),
      loai: clearLoai ? null : (loai ?? this.loai),
      namHoc: clearNamHoc ? null : (namHoc ?? this.namHoc),
      sort: sort ?? this.sort,
    );
  }
}
