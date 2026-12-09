import 'package:flutter/material.dart';

import 'app.dart';
import 'data/api_repository.dart';
import 'data/local_repository.dart';
import 'data/repository.dart';
import 'state/app_controller.dart';

/// Set at build time with `--dart-define=API_BASE=https://<worker>.workers.dev`.
/// An empty value keeps the local prototype mode available for development.
const String kApiBaseUrl = String.fromEnvironment('API_BASE');

InventoryRepository buildRepository() {
  if (kApiBaseUrl.isNotEmpty) {
    return ApiRepository(baseUrl: kApiBaseUrl);
  }
  return LocalRepository();
}

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final controller = AppController(buildRepository());
  runApp(InventoryApp(controller: controller));
  // Loads persisted state (seeding demo data on first run) then notifies.
  controller.initialise();
}
