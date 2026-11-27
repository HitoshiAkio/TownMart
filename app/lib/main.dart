import 'package:flutter/material.dart';

import 'app.dart';
import 'data/api_repository.dart';
import 'data/local_repository.dart';
import 'data/repository.dart';
import 'state/app_controller.dart';

/// Set this to a running server's base URL to switch the whole app onto the
/// HTTP backend (see `ApiRepository`). Leave it `null` to use on-device
/// storage. No screen changes are required either way.
const String? kApiBaseUrl = null;

InventoryRepository buildRepository() {
  final baseUrl = kApiBaseUrl;
  if (baseUrl != null && baseUrl.isNotEmpty) {
    return ApiRepository(baseUrl: baseUrl);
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
