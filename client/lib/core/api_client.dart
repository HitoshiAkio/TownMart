import 'dart:async';
import 'dart:convert';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:http/http.dart' as http;

import '../models/models.dart';

/// Default API origin.
///
/// * web + desktop -> `http://localhost:8080`
/// * Android emulator -> `http://10.0.2.2:8080` (the host machine)
///
/// Override at build/run time with `--dart-define=API_BASE=http://192.168.1.5:8080`.
String resolveBaseUrl() {
  const fromEnvironment = String.fromEnvironment('API_BASE');
  if (fromEnvironment.isNotEmpty) return fromEnvironment;
  if (!kIsWeb && Platform.isAndroid) return 'http://10.0.2.2:8080';
  if (!kIsWeb && Platform.isWindows) return 'http://localhost:8080';
  return 'http://localhost:8080';
}

/// Thin HTTP wrapper around the inventory API.
///
/// Every call funnels through [send], which attaches the bearer token and
/// turns the server's `{"error": "..."}` payloads into [ApiResult.fail] so the
/// UI can display the exact message the original prototype showed.
class ApiClient {
  ApiClient({http.Client? client, String? baseUrl})
      : _client = client ?? http.Client(),
        baseUrl = baseUrl ?? resolveBaseUrl();

  final http.Client _client;
  String baseUrl;
  String? token;

  static const _timeout = Duration(seconds: 25);

  Future<ApiResult<dynamic>> send(
    String method,
    String path, {
    Object? body,
    Map<String, String> query = const {},
  }) async {
    final uri = Uri.parse('$baseUrl$path')
        .replace(queryParameters: query.isEmpty ? null : query);

    try {
      final request = http.Request(method, uri);
      request.headers['accept'] = 'application/json';
      if (body != null) {
        request.headers['content-type'] = 'application/json; charset=utf-8';
        request.body = jsonEncode(body);
      }
      final bearer = token;
      if (bearer != null && bearer.isNotEmpty) {
        request.headers['authorization'] = 'Bearer $bearer';
      }

      final streamed = await _client.send(request).timeout(_timeout);
      final response = await http.Response.fromStream(streamed);
      return _interpret(response);
    } on TimeoutException {
      return ApiResult.fail('The inventory server took too long to respond.');
    } catch (_) {
      return ApiResult.fail(
        'Could not reach the inventory server at $baseUrl. '
        'Start it with `dart run bin/server.dart` in the server folder.',
      );
    }
  }

  ApiResult<dynamic> _interpret(http.Response response) {
    dynamic decoded;
    final text = response.body;
    if (text.isNotEmpty) {
      try {
        decoded = jsonDecode(text);
      } catch (_) {
        decoded = null;
      }
    }
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return ApiResult.ok(decoded);
    }
    final message = decoded is Map
        ? '${decoded['error'] ?? 'The request could not be completed.'}'
        : 'The request could not be completed.';
    return ApiResult.fail(message);
  }

  // --- convenience wrappers --------------------------------------------

  Future<ApiResult<dynamic>> get(String path, {Map<String, String> query = const {}}) =>
      send('GET', path, query: query);

  Future<ApiResult<dynamic>> post(String path, [Object? body]) =>
      send('POST', path, body: body ?? const {});

  Future<ApiResult<dynamic>> patch(String path, [Object? body]) =>
      send('PATCH', path, body: body ?? const {});

  Future<ApiResult<dynamic>> delete(String path, [Object? body]) =>
      send('DELETE', path, body: body);

  void dispose() => _client.close();
}
