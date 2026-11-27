import 'package:web/web.dart' as web;

import 'store_contract.dart';

/// Browser `localStorage` backed store used by the web target.
class WebKeyValueStore implements KeyValueStore {
  @override
  Future<void> init() async {
    // localStorage is synchronous and always available on the web target.
  }

  @override
  String? read(String key) {
    try {
      return web.window.localStorage.getItem(key);
    } catch (_) {
      // Private-browsing modes can throw on access.
      return null;
    }
  }

  @override
  Future<void> write(String key, String value) async {
    try {
      web.window.localStorage.setItem(key, value);
    } catch (_) {
      // Quota exceeded: keep the in-memory copy authoritative.
    }
  }

  @override
  Future<void> remove(String key) async {
    try {
      web.window.localStorage.removeItem(key);
    } catch (_) {
      // Ignore: value is already gone from the caller's perspective.
    }
  }
}

/// Factory used by the repository via conditional import.
KeyValueStore createStore() => WebKeyValueStore();
