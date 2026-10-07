import 'dart:io';

import 'package:path/path.dart';
import 'package:sqflite/sqflite.dart';

class DocumentLocalDb {
  static final DocumentLocalDb instance = DocumentLocalDb._internal();
  static Database? _database;

  DocumentLocalDb._internal();

  Future<Database> get database async {
    if (_database != null) return _database!;
    _database = await _initDatabase();
    return _database!;
  }

  Future<Database> _initDatabase() async {
    final databasesPath = await getDatabasesPath();
    final databasePath = join(databasesPath, 'student_docs.db');

    return openDatabase(
      databasePath,
      version: 1,
      onCreate: (db, version) async {
        await db.execute('''
          CREATE TABLE TAI_LIEU_OFFLINE (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ma_tai_lieu INTEGER NOT NULL UNIQUE,
            tieu_de TEXT NOT NULL,
            local_path TEXT NOT NULL,
            dinh_dang_file TEXT,
            dung_luong INTEGER,
            ngay_tai TEXT NOT NULL
          )
        ''');
      },
    );
  }

  Future<void> saveDownloadedDocument({
    required int maTaiLieu,
    required String tieuDe,
    required String localPath,
    String? dinhDangFile,
    int? dungLuong,
  }) async {
    final db = await database;

    await db.insert(
      'TAI_LIEU_OFFLINE',
      {
        'ma_tai_lieu': maTaiLieu,
        'tieu_de': tieuDe,
        'local_path': localPath,
        'dinh_dang_file': dinhDangFile,
        'dung_luong': dungLuong,
        'ngay_tai': DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<List<Map<String, dynamic>>> getDownloadedDocuments() async {
    final db = await database;
    return db.query(
      'TAI_LIEU_OFFLINE',
      orderBy: 'ngay_tai DESC',
    );
  }

  Future<Map<String, dynamic>?> getDownloadedDocument(int maTaiLieu) async {
    final db = await database;

    final result = await db.query(
      'TAI_LIEU_OFFLINE',
      where: 'ma_tai_lieu = ?',
      whereArgs: [maTaiLieu],
      limit: 1,
    );

    if (result.isEmpty) return null;
    return result.first;
  }

  Future<void> deleteDownloadedDocument(int maTaiLieu) async {
    final db = await database;

    final existing = await getDownloadedDocument(maTaiLieu);
    if (existing == null) return;

    final localPath = existing['local_path']?.toString();
    if (localPath != null && localPath.isNotEmpty) {
      final file = File(localPath);
      if (await file.exists()) {
        await file.delete();
      }
    }

    await db.delete(
      'TAI_LIEU_OFFLINE',
      where: 'ma_tai_lieu = ?',
      whereArgs: [maTaiLieu],
    );
  }
}
