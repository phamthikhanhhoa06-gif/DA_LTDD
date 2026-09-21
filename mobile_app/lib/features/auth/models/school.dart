class School {
  final int maTruong;
  final String tenTruong;
  final String maCode;
  final String mienEmailEdu;

  School({
    required this.maTruong,
    required this.tenTruong,
    required this.maCode,
    required this.mienEmailEdu,
  });

  factory School.fromJson(Map<String, dynamic> json) {
    return School(
      maTruong: int.tryParse(json['ma_truong'].toString()) ?? 0,
      tenTruong: json['ten_truong']?.toString() ?? '',
      maCode: json['ma_code']?.toString() ?? '',
      mienEmailEdu: json['mien_email_edu']?.toString() ?? '',
    );
  }
}