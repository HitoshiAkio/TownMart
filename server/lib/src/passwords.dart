import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';

/// PBKDF2-HMAC-SHA256 password hashing.
///
/// The browser prototype stored plain-text passwords in `localStorage`; this
/// replaces that with a salted, iterated hash so the server never keeps a
/// reversible copy of a credential.

const int _iterations = 100000;
const int _saltBytes = 16;
const int _keyBytes = 32;

final Random _random = Random.secure();

/// Returns `pbkdf2-sha256$<iterations>$<salt hex>$<hash hex>`.
String hashPassword(String password) {
  final salt = List<int>.generate(_saltBytes, (_) => _random.nextInt(256));
  final key = _pbkdf2(utf8.encode(password), salt, _iterations, _keyBytes);
  return 'pbkdf2-sha256\$$_iterations\$${_toHex(salt)}\$${_toHex(key)}';
}

/// Constant-time-ish verification of [password] against a stored hash.
bool verifyPassword(String password, String stored) {
  final parts = stored.split('\$');
  if (parts.length != 4 || parts[0] != 'pbkdf2-sha256') return false;
  final iterations = int.tryParse(parts[1]);
  if (iterations == null || iterations < 1000) return false;
  final salt = _fromHex(parts[2]);
  final expected = _fromHex(parts[3]);
  final actual = _pbkdf2(
    utf8.encode(password),
    salt,
    iterations,
    expected.length,
  );
  if (actual.length != expected.length) return false;
  var diff = 0;
  for (var i = 0; i < actual.length; i++) {
    diff |= actual[i] ^ expected[i];
  }
  return diff == 0;
}

List<int> _pbkdf2(
  List<int> password,
  List<int> salt,
  int iterations,
  int keyLength,
) {
  final hmac = Hmac(sha256, password);
  const blockSize = 32; // SHA-256 digest length
  final blockCount = (keyLength / blockSize).ceil();
  final derived = <int>[];
  for (var block = 1; block <= blockCount; block++) {
    final index = [
      (block >> 24) & 0xff,
      (block >> 16) & 0xff,
      (block >> 8) & 0xff,
      block & 0xff,
    ];
    var u = hmac.convert([...salt, ...index]).bytes;
    final accumulator = List<int>.from(u);
    for (var i = 1; i < iterations; i++) {
      u = hmac.convert(u).bytes;
      for (var j = 0; j < accumulator.length; j++) {
        accumulator[j] ^= u[j];
      }
    }
    derived.addAll(accumulator);
  }
  return derived.sublist(0, keyLength);
}

String _toHex(List<int> bytes) =>
    bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();

List<int> _fromHex(String value) {
  final out = <int>[];
  for (var i = 0; i + 1 < value.length; i += 2) {
    out.add(int.parse(value.substring(i, i + 2), radix: 16));
  }
  return out;
}
