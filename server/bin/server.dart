import 'dart:io';

import 'package:path/path.dart' as p;
import 'package:shelf/shelf.dart';
import 'package:shelf/shelf_io.dart' as shelf_io;

import 'package:inventory_server/src/api.dart';
import 'package:inventory_server/src/seed.dart';
import 'package:inventory_server/src/store.dart';

/// Entry point for the Inventory System API server.
///
/// Run it with `dart run bin/server.dart` from the `server/` directory, then
/// point the Flutter client at `http://localhost:8080` (web) or
/// `http://10.0.2.2:8080` (Android emulator).
Future<void> main() async {
  final port = int.tryParse(Platform.environment['PORT'] ?? '') ?? 8080;
  final dbPath =
      Platform.environment['INVENTORY_DB'] ??
      p.join(Directory.current.path, 'data');
  final ownerAccessCode = Platform.environment['OWNER_ACCESS_CODE'] ?? '';
  final ownerMinutes =
      int.tryParse(Platform.environment['OWNER_SESSION_MINUTES'] ?? '') ?? 30;

  final store = Store();
  await store.open(dbPath);
  await seedIfEmpty(store);

  final router = Api(
    store,
    ownerAccessCode: ownerAccessCode,
    ownerSessionTtl: Duration(minutes: ownerMinutes),
  ).buildRouter();
  final handler = const Pipeline()
      .addMiddleware(logRequests())
      .addMiddleware(_cors())
      .addHandler(router.call);

  final server = await shelf_io.serve(handler, InternetAddress.anyIPv4, port);
  stdout.writeln('Inventory API listening on http://localhost:${server.port}');
  stdout.writeln('Database directory: $dbPath');
  stdout.writeln('Demo admin login: adminTM / adminadmin123');
  stdout.writeln(
    ownerAccessCode.isEmpty
        ? 'Owner console: DISABLED (set OWNER_ACCESS_CODE to enable '
              '/api/owner/*)'
        : 'Owner console: enabled (POST /api/owner/login)',
  );
}

/// Allows the Flutter web client (any origin) and the mobile clients to call
/// the API, including preflight requests for PATCH/DELETE.
Middleware _cors() {
  const headers = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'access-control-allow-headers': 'origin, authorization, content-type',
    'access-control-max-age': '86400',
  };
  return (inner) => (request) async {
    if (request.method == 'OPTIONS') {
      return Response(204, headers: headers);
    }
    final response = await inner(request);
    return response.change(headers: {...response.headers, ...headers});
  };
}
