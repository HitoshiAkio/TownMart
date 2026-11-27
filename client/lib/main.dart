import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'core/api_client.dart';
import 'core/theme.dart';
import 'screens/login_screen.dart';
import 'screens/shell.dart';
import 'state/app_state.dart';
import 'widgets/brand.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final api = ApiClient();
  final state = AppState(api);
  // Restores a previous session; the splash screen shows until it settles.
  state.restoreSession();
  runApp(InventoryApp(state: state));
}

class InventoryApp extends StatelessWidget {
  const InventoryApp({super.key, required this.state});

  final AppState state;

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider<AppState>.value(
      value: state,
      child: MaterialApp(
        title: 'Inventory System',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light(),
        home: Consumer<AppState>(
          builder: (context, app, _) {
            if (!app.bootstrapped) return const SplashScreen();
            if (!app.signedIn) return const LoginScreen();
            return const Shell();
          },
        ),
      ),
    );
  }
}

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      backgroundColor: AppColors.loginBackdrop,
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            BrandSeal(name: 'Inventory', accent: '#e77c1f', size: 46),
            SizedBox(height: 16),
            Text(
              'Loading inventory…',
              style: TextStyle(color: AppColors.sage, fontSize: 13),
            ),
            SizedBox(height: 14),
            SizedBox(
              width: 22,
              height: 22,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: AppColors.orange,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
