import 'package:path/path.dart' as path;
import 'package:sqflite/sqflite.dart';

import '../models/category_item.dart';
import '../models/document_model.dart';

class LocalHistoryService {
  static final LocalHistoryService _instance = LocalHistoryService._internal();
  factory LocalHistoryService() => _instance;
  LocalHistoryService._internal();

  static const int _maxKeywords = 30;
  Database? _db;

  Future<Database> get _database async {
    _db ??= await _initDb();
    return _db!;
  }

  Future<Database> _initDb() async {
    final dbPath = await getDatabasesPath();
    final fullPath = path.join(dbPath, 'social_local.db');

    return openDatabase(
      fullPath,
      version: 2,
      onCreate: (db, version) async {
        await _createV1(db);
        await _createV2(db);
      },
      onUpgrade: (db, oldVersion, newVersion) async {
        if (oldVersion < 2) await _createV2(db);
      },
    );
  }

  Future<void> _createV1(Database db) async {
    await db.execute('''
      CREATE TABLE LICH_SU_TIM_KIEM_LOCAL (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tu_khoa TEXT NOT NULL,
        thoi_gian_tim TEXT NOT NULL
      )
    ''');
    await db.execute('''
      CREATE TABLE CACHE_DANH_MUC (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        loai_danh_muc TEXT NOT NULL, -- 'truong' | 'mon_hoc' | 'loai_tai_lieu'
        ma_muc INTEGER NOT NULL,
        ten_muc TEXT NOT NULL,
        ngay_cap_nhat TEXT NOT NULL
      )
    ''');
  }

  Future<void> _createV2(Database db) async {
    // Môn học cần biết thuộc trường nào để lọc theo trường khi offline
    await db.execute('ALTER TABLE CACHE_DANH_MUC ADD COLUMN ma_truong INTEGER');
    await db.execute('''
      CREATE TABLE TAI_LIEU_DA_LUU_LOCAL (
        ma_tai_lieu INTEGER PRIMARY KEY,
        tieu_de TEXT NOT NULL,
        mo_ta TEXT,
        nam_hoc TEXT,
        dinh_dang_file TEXT,
        luot_tai INTEGER DEFAULT 0,
        diem_danh_gia_tb REAL DEFAULT 0,
        so_luot_danh_gia INTEGER DEFAULT 0,
        ten_mon_hoc TEXT,
        ten_loai TEXT,
        ten_truong TEXT,
        ten_nguoi_dang TEXT,
        ngay_tao TEXT,
        ngay_luu TEXT NOT NULL
      )
    ''');
    await db.execute(
      'CREATE INDEX IF NOT EXISTS IX_LSTK_THOIGIAN ON LICH_SU_TIM_KIEM_LOCAL(thoi_gian_tim DESC)',
    );
  }

  // ---------------- Lịch sử tìm kiếm ----------------

  /// Lưu từ khóa: xóa bản cũ trùng → chèn lên đầu → giữ tối đa 30 từ khóa.
  Future<void> saveSearchKeyword(String tuKhoa) async {
    final kw = tuKhoa.trim();
    if (kw.isEmpty) return;
    final db = await _database;
    await db.transaction((txn) async {
      await txn.delete(
        'LICH_SU_TIM_KIEM_LOCAL',
        where: 'LOWER(tu_khoa) = LOWER(?)',
        whereArgs: [kw],
      );
      await txn.insert('LICH_SU_TIM_KIEM_LOCAL', {
        'tu_khoa': kw,
        'thoi_gian_tim': DateTime.now().toIso8601String(),
      });
      await txn.rawDelete(
        '''
        DELETE FROM LICH_SU_TIM_KIEM_LOCAL WHERE id NOT IN (
          SELECT id FROM LICH_SU_TIM_KIEM_LOCAL ORDER BY thoi_gian_tim DESC LIMIT ?
        )
      ''',
        [_maxKeywords],
      );
    });
  }

  /// "Tìm kiếm gần đây", mới nhất trước.
  Future<List<String>> getRecentKeywords({int limit = 10}) async {
    final db = await _database;
    final rows = await db.query(
      'LICH_SU_TIM_KIEM_LOCAL',
      orderBy: 'thoi_gian_tim DESC',
      limit: limit,
    );
    return rows.map((r) => r['tu_khoa'] as String).toSet().toList();
  }

  Future<void> deleteKeyword(String tuKhoa) async {
    final db = await _database;
    await db.delete(
      'LICH_SU_TIM_KIEM_LOCAL',
      where: 'tu_khoa = ?',
      whereArgs: [tuKhoa],
    );
  }

  Future<void> clearAllKeywords() async {
    final db = await _database;
    await db.delete('LICH_SU_TIM_KIEM_LOCAL');
  }

  // ---------------- Cache danh mục ----------------

  /// Ghi đè cache cho 1 loại danh mục bằng dữ liệu mới lấy từ API.
  Future<void> cacheDanhMuc(
    String loaiDanhMuc,
    List<Map<String, dynamic>> items,
  ) async {
    final db = await _database;
    final now = DateTime.now().toIso8601String();
    await db.transaction((txn) async {
      await txn.delete(
        'CACHE_DANH_MUC',
        where: 'loai_danh_muc = ?',
        whereArgs: [loaiDanhMuc],
      );
      final batch = txn.batch();
      for (final item in items) {
        batch.insert('CACHE_DANH_MUC', {
          'loai_danh_muc': loaiDanhMuc,
          'ma_muc': item['ma_muc'],
          'ten_muc': item['ten_muc'],
          'ma_truong': item['ma_truong'],
          'ngay_cap_nhat': now,
        });
      }
      await batch.commit(noResult: true);
    });
  }

  Future<List<Map<String, dynamic>>> getCachedDanhMuc(
    String loaiDanhMuc,
  ) async {
    final db = await _database;
    return db.query(
      'CACHE_DANH_MUC',
      where: 'loai_danh_muc = ?',
      whereArgs: [loaiDanhMuc],
      orderBy: 'ten_muc',
    );
  }

  /// Lưu toàn bộ bundle danh mục vào cache.
  Future<void> cacheBundle(CategoryBundle bundle) async {
    await cacheDanhMuc(
      'truong',
      bundle.truong.map((e) => e.toCacheJson()).toList(),
    );
    await cacheDanhMuc(
      'mon_hoc',
      bundle.monHoc.map((e) => e.toCacheJson()).toList(),
    );
    await cacheDanhMuc(
      'loai_tai_lieu',
      bundle.loaiTaiLieu.map((e) => e.toCacheJson()).toList(),
    );
  }

  /// Đọc toàn bộ danh mục từ cache (dùng ngay khi mở màn tìm kiếm / mất mạng).
  Future<CategoryBundle> getCachedBundle() async {
    List<CategoryItem> map(String loai, List<Map<String, dynamic>> rows) => rows
        .map(
          (r) => CategoryItem(
            loai: loai,
            maMuc: r['ma_muc'] as int,
            tenMuc: r['ten_muc'] as String,
            maTruong: r['ma_truong'] as int?,
          ),
        )
        .toList();
    return CategoryBundle(
      truong: map('truong', await getCachedDanhMuc('truong')),
      monHoc: map('mon_hoc', await getCachedDanhMuc('mon_hoc')),
      loaiTaiLieu: map(
        'loai_tai_lieu',
        await getCachedDanhMuc('loai_tai_lieu'),
      ),
      fromCache: true,
    );
  }

  // ---------------- Tài liệu đã lưu (bookmark) ----------------

  Future<void> saveDocument(DocumentModel doc) async {
    final db = await _database;
    await db.insert('TAI_LIEU_DA_LUU_LOCAL', {
      ...doc.toLocalJson(),
      'ngay_luu': DateTime.now().toIso8601String(),
    }, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  Future<void> unsaveDocument(int maTaiLieu) async {
    final db = await _database;
    await db.delete(
      'TAI_LIEU_DA_LUU_LOCAL',
      where: 'ma_tai_lieu = ?',
      whereArgs: [maTaiLieu],
    );
  }

  /// Bật/tắt lưu, trả về trạng thái mới (true = đã lưu).
  Future<bool> toggleSaved(DocumentModel doc) async {
    if (await isSaved(doc.maTaiLieu)) {
      await unsaveDocument(doc.maTaiLieu);
      return false;
    }
    await saveDocument(doc);
    return true;
  }

  Future<bool> isSaved(int maTaiLieu) async {
    final db = await _database;
    final rows = await db.query(
      'TAI_LIEU_DA_LUU_LOCAL',
      columns: ['ma_tai_lieu'],
      where: 'ma_tai_lieu = ?',
      whereArgs: [maTaiLieu],
    );
    return rows.isNotEmpty;
  }

  Future<Set<int>> getSavedIds() async {
    final db = await _database;
    final rows = await db.query(
      'TAI_LIEU_DA_LUU_LOCAL',
      columns: ['ma_tai_lieu'],
    );
    return rows.map((r) => r['ma_tai_lieu'] as int).toSet();
  }

  Future<List<DocumentModel>> getSavedDocuments() async {
    final db = await _database;
    final rows = await db.query(
      'TAI_LIEU_DA_LUU_LOCAL',
      orderBy: 'ngay_luu DESC',
    );
    return rows
        .map((r) => DocumentModel.fromJson(Map<String, dynamic>.from(r)))
        .toList();
  }
}
