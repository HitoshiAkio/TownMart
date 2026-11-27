import 'package:flutter/material.dart';

import 'core/theme.dart';
import 'screens/login_screen.dart';
import 'screens/shell/admin_shell.dart';
import 'screens/shell/staff_shell.dart';
import 'state/app_controller.dart';
import 'state/app_scope.dart';
import 'widgets/common.dart';

/// Root widget: picks the login screen, admin shell, or staff shell based on
/// the current session and role.
class InventoryApp extends StatelessWidget {
  const InventoryApp({super.key, required this.controller});

  final AppController controller;

  @override
  Widget build(BuildContext context) {
    return AppScope(
      controller: controller,
      child: ListenableBuilder(
        listenable: controller,
        builder: (context, _) {
          return MaterialApp(
            title: 'Town Mart',
            debugShowCheckedModeBanner: false,
            theme: buildAppTheme(),
            home: _resolveHome(controller),
          );
        },
      ),
    );
  }

  Widget _resolveHome(AppController c) {
    if (!c.initialised) return const SplashScreen();
    if (!c.isLoggedIn) return LoginScreen(controller: c);
    return c.isAdmin ? const AdminShell() : const StaffShell();
  }
}

/// Shown while persisted state is being loaded.
class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      backgroundColor: AppColors.page,
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            BrandSeal(size: 46),
            SizedBox(height: 16),
            SizedBox(
              width: 26,
              height: 26,
              child: CircularProgressIndicator(
                strokeWidth: 2.5,
                color: AppColors.orange,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
