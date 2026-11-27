import 'dart:convert';
import 'dart:io';

import 'store_contract.dart';

/// File-backed store used by desktop and mobile targets.
///
/// Values are held in a single JSON object so a whole app state snapshot can be
/// written atomically with one file replacement.
class FileKeyValueStore implements KeyValueStore {
  FileKeyValueStore(this._file);

  final File _file;
  final Map<String, String> _values = <String, String>{};
  bool _initialised = false;

  /// Builds the store at `<user config>/inventory_app/local_store.json`.
  factory FileKeyValueStore.defaultLocation() =>
      FileKeyValueStore(File(_defaultPath()));

  static String _defaultPath() {
    final separator = Platform.pathSeparator;
    final base = _configDirectory();
    return [
      base,
      'inventory_app',
      'local_store.json',
    ].join(separator);
  }

  static String _configDirectory() {
    if (Platform.isWindows) {
      final appData = Platform.environment['APPDATA'];
      if (appData != null && appData.isNotEmpty) return appData;
    }
    if (Platform.isMacOS) {
      final home = Platform.environment['HOME'];
      if (home != null && home.isNotEmpty) {
        return '$home/Library/Application Support';
      }
    }
    final xdg = Platform.environment['XDG_DATA_HOME'];
    if (xdg != null && xdg.isNotEmpty) return xdg;
    final home = Platform.environment['HOME'] ??
        Platform.environment['USERPROFILE'];
    if (home != null && home.isNotEmpty) return '$home/.local/share';
    return Directory.current.path;
  }

  @override
  Future<void> init() async {
    if (_initialised) return;
    _initialised = true;
    try {
      if (await _file.exists()) {
        final raw = await _file.readAsString();
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) {
          decoded.forEach((key, value) {
            if (value is String) _values[key] = value;
          });
        }
      }
    } catch (_) {
      // A corrupt store must never brick the app; start empty instead.
      _values.clear();
    }
  }

  @override
  String? read(String key) => _values[key];

  @override
  Future<void> write(String key, String value) async {
    _values[key] = value;
    await _flush();
  }

  @override
  Future<void> remove(String key) async {
    _values.remove(key);
    await _flush();
  }

  Future<void> _flush() async {
    try {
      final directory = _file.parent;
      if (!await directory.exists()) {
        await directory.create(recursive: true);
      }
      final payload = jsonEncode(_values);
      // Write to a temp file first so a crash mid-write cannot corrupt state.
      final temp = File('${_file.path}.tmp');
      await temp.writeAsString(payload, flush: true);
      if (await _file.exists()) {
        await _file.delete();
      }
      await temp.rename(_file.path);
    } catch (_) {
      // Persistence is best-effort; in-memory state stays authoritative.
    }
  }
}

/// Factory used by the repository via conditional import.
KeyValueStore createStore() => FileKeyValueStore.defaultLocation();
