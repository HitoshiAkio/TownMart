import 'dart:math';

import 'package:intl/intl.dart';

/// Generates a unique id, mirroring `makeId()` in `app.js`.
String makeId() {
  final rand = Random.secure();
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  final buffer = StringBuffer();
  for (var i = 0; i < 20; i++) {
    buffer.write(chars[rand.nextInt(chars.length)]);
  }
  return buffer.toString();
}

/// First two initials upper-cased, matching `initials()` in `app.js`.
String initials(String? name) {
  final parts = (name ?? 'A').trim().split(RegExp(r'\s+'));
  final taken = parts.take(2).map((p) => p.isEmpty ? '' : p[0]).join();
  return taken.toUpperCase().isEmpty ? 'A' : taken.toUpperCase();
}

/// Formats integer cents as Philippine peso, e.g. `moneyCents(12000)` -> `₱120.00`.
String moneyCents(num? cents) {
  final formatter = NumberFormat.currency(
    locale: 'en_PH',
    name: 'PHP',
    symbol: '₱',
    decimalDigits: 2,
  );
  return formatter.format((cents ?? 0) / 100);
}

/// Formats a timestamp the way the web app did (Asia/Manila).
String formatDateManila(Object? value) {
  final date = _parseDate(value);
  if (date == null) return '';
  return DateFormat('MMM d, y, h:mm a').format(date.toUtc().toLocal());
}

/// `yyyy-MM-dd` for a timestamp in Asia/Manila, used by history date filters.
String dayInManila(Object? value) {
  final date = _parseDate(value);
  if (date == null) return '';
  // Asia/Manila is UTC+8 with no daylight saving.
  final manila = date.toUtc().add(const Duration(hours: 8));
  return DateFormat('yyyy-MM-dd').format(manila);
}

/// Short `Mon d, y` label used for business creation dates.
String formatShortDate(Object? value) {
  final date = _parseDate(value);
  if (date == null) return '';
  return DateFormat('MMM d, y').format(date.toUtc().toLocal());
}

/// Locale-independent date only, used inside reports.
String formatPlainDate(DateTime date) {
  return DateFormat('MMM d, y').format(date);
}

DateTime? _parseDate(Object? value) {
  if (value == null) return null;
  if (value is DateTime) return value;
  final text = value.toString();
  if (text.isEmpty) return null;
  return DateTime.tryParse(text);
}

/// `true` when [value] is a whole number.
bool isWholeNumber(num value) => value == value.roundToDouble();

/// Human label for a history action, e.g. `STOCK_ADDED` -> `STOCK ADDED`.
String actionLabel(String action) => action.replaceAll('_', ' ');
