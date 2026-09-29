/// Model đại diện cho bảng DANH_GIA.
class RatingModel {
  final int soSao; // 1-5
  final String? nhanXet;

  RatingModel({required this.soSao, this.nhanXet})
      : assert(soSao >= 1 && soSao <= 5, 'so_sao phải từ 1 đến 5');

  Map<String, dynamic> toRequestJson() => {
        'so_sao': soSao,
        if (nhanXet != null) 'nhan_xet': nhanXet,
      };
}
