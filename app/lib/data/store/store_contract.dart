/// Minimal key/value persistence contract.
///
/// Two implementations exist:
///  * [FileKeyValueStore] (`dart:io`) writes a JSON map to disk for desktop and
///    mobile targets.
///  * [WebKeyValueStore] (`package:web`) uses the browser `localStorage`.
///
/// Neither uses a Flutter plugin, so every target builds without requiring
/// Developer Mode / symlink support on Windows.
abstract class KeyValueStore {
  /// Loads any persisted values into memory. Safe to call more than once.
  Future<void> init();

  /// Returns the raw value for [key], or `null` when absent.
  String? read(String key);

  /// Persists [value] under [key].
  Future<void> write(String key, String value);

  /// Deletes the value stored under [key].
  Future<void> remove(String key);
}
