import 'package:sqflite/sqflite.dart';
import 'package:path/path.dart' as path;

/// Quản lý 2 bảng SQLite cục bộ thuộc luồng Search & Social:
///  - LICH_SU_TIM_KIEM_LOCAL: lưu từ khóa tìm kiếm gần đây
///  - CACHE_DANH_MUC: cache danh mục Trường/Môn học/Loại tài liệu để load filter nhanh
///
/// LƯU Ý: Nếu nhóm đã có 1 file mở kết nối SQLite dùng chung (ví dụ
/// core/database/app_database.dart, quản lý luôn bảng TAI_LIEU_OFFLINE của
/// yêu cầu offline), hãy dùng chung Database instance đó thay vì mở riêng
/// ở đây để tránh xung đột / mở nhiều kết nối cùng lúc.
class LocalHistoryService {
  static final LocalHistoryService _instance = LocalHistoryService._internal();
  factory LocalHistoryService() => _instance;
  LocalHistoryService._internal();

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
      version: 1,
      onCreate: (db, version) async {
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
      },
    );
  }

  // ---------------- Lịch sử tìm kiếm ----------------

  Future<void> saveSearchKeyword(String tuKhoa) async {
    if (tuKhoa.trim().isEmpty) return;
    final db = await _database;
    await db.insert('LICH_SU_TIM_KIEM_LOCAL', {
      'tu_khoa': tuKhoa.trim(),
      'thoi_gian_tim': DateTime.now().toIso8601String(),
    });
  }

  /// Lấy danh sách "Tìm kiếm gần đây", mới nhất trước, giới hạn [limit] từ khóa.
  Future<List<String>> getRecentKeywords({int limit = 10}) async {
    final db = await _database;
    final rows = await db.query(
      'LICH_SU_TIM_KIEM_LOCAL',
      orderBy: 'thoi_gian_tim DESC',
      limit: limit,
    );
    return rows.map((r) => r['tu_khoa'] as String).toSet().toList(); // toSet() bỏ trùng
  }

  Future<void> deleteKeyword(String tuKhoa) async {
    final db = await _database;
    await db.delete('LICH_SU_TIM_KIEM_LOCAL', where: 'tu_khoa = ?', whereArgs: [tuKhoa]);
  }

  Future<void> clearAllKeywords() async {
    final db = await _database;
    await db.delete('LICH_SU_TIM_KIEM_LOCAL');
  }

  // ---------------- Cache danh mục ----------------

  /// Ghi đè cache cho 1 loại danh mục (ví dụ 'mon_hoc') bằng dữ liệu mới lấy từ API.
  Future<void> cacheDanhMuc(String loaiDanhMuc, List<Map<String, dynamic>> items) async {
    final db = await _database;
    await db.transaction((txn) async {
      await txn.delete('CACHE_DANH_MUC', where: 'loai_danh_muc = ?', whereArgs: [loaiDanhMuc]);
      for (final item in items) {
        await txn.insert('CACHE_DANH_MUC', {
          'loai_danh_muc': loaiDanhMuc,
          'ma_muc': item['ma_muc'],
          'ten_muc': item['ten_muc'],
          'ngay_cap_nhat': DateTime.now().toIso8601String(),
        });
      }
    });
  }

  Future<List<Map<String, dynamic>>> getCachedDanhMuc(String loaiDanhMuc) async {
    final db = await _database;
    return db.query('CACHE_DANH_MUC', where: 'loai_danh_muc = ?', whereArgs: [loaiDanhMuc]);
  }
}
