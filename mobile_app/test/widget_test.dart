import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:mobile_app/features/auth/screens/login_screen.dart';

void main() {
  testWidgets('Hiển thị màn hình đăng nhập', (WidgetTester tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: LoginScreen(),
      ),
    );

    // "Đăng nhập" xuất hiện 2 lần: tiêu đề + nút bấm
    expect(find.text('Đăng nhập'), findsNWidgets(2));

    // Có đúng 1 nút FilledButton mang chữ "Đăng nhập"
    expect(
      find.widgetWithText(FilledButton, 'Đăng nhập'),
      findsOneWidget,
    );

    // Có 2 ô nhập liệu: email và mật khẩu
    expect(find.byType(TextFormField), findsNWidgets(2));

    // Có link chuyển sang màn Đăng ký
    expect(find.text('Chưa có tài khoản? Đăng ký'), findsOneWidget);
  });

  testWidgets('Bỏ trống form thì hiện lỗi validate',
      (WidgetTester tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: LoginScreen(),
      ),
    );

    // Bấm nút Đăng nhập khi chưa nhập gì
    await tester.tap(find.widgetWithText(FilledButton, 'Đăng nhập'));
    await tester.pump();

    expect(find.text('Vui lòng nhập email'), findsOneWidget);
    expect(find.text('Vui lòng nhập mật khẩu'), findsOneWidget);
  });

  testWidgets('Nhập email sai định dạng thì báo lỗi',
      (WidgetTester tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: LoginScreen(),
      ),
    );

    await tester.enterText(find.byType(TextFormField).first, 'khongcoat');
    await tester.tap(find.widgetWithText(FilledButton, 'Đăng nhập'));
    await tester.pump();

    expect(find.text('Email không hợp lệ'), findsOneWidget);
  });
}