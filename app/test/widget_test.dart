// This is a basic Flutter widget test.
//
// To perform an interaction with a widget in your test, use the WidgetTester
// utility in the flutter_test package. For example, you can send tap and scroll
// gestures. You can also use WidgetTester to find child widgets in the widget
// tree, read text, and verify that the values of widget properties are correct.

import 'package:flutter_test/flutter_test.dart';

import 'package:inventory_app/app.dart';
import 'package:inventory_app/data/local_repository.dart';
import 'package:inventory_app/state/app_controller.dart';

void main() {
  testWidgets('App renders login workspace portal', (WidgetTester tester) async {
    final controller = AppController(LocalRepository());
    await controller.initialise();
    await tester.pumpWidget(InventoryApp(controller: controller));
    await tester.pumpAndSettle();

    expect(find.text('Choose Workspace'), findsOneWidget);
  });
}
