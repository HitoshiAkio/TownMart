import 'package:flutter/material.dart';

import 'app.dart';
import 'data/api_repository.dart';
import 'data/local_repository.dart';
import 'data/repository.dart';
import 'state/app_controller.dart';

/// Defaults to the live TownMart Cloudflare Worker API.
/// Override with `--dart-define=API_BASE=...` or `--dart-define=API_BASE=` for local prototype mode.
const String kApiBaseUrl = String.fromEnvironment(
  'API_BASE',
  defaultValue: 'https://townmart-api.townmart-tism-api.workers.dev',
);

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
