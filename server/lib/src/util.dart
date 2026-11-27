import 'dart:convert';
import 'dart:math';

/// Small shared helpers: id generation, hex encoding, Manila time handling.
///
/// The original prototype formats money in PHP and all timestamps in
/// `Asia/Manila`. Manila observes UTC+8 all year (no DST), so the offset can be
/// applied without pulling in a timezone database.

final Random _secure = Random.secure();

/// Random, URL-safe identifier in the same spirit as `crypto.randomUUID()`.
String newId() {
  final bytes = List<int>.generate(16, (_) => _secure.nextInt(256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant
  final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
  return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-'
      '${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
}

String toHex(List<int> bytes) =>
    bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();

List<int> fromHex(String value) {
  final out = <int>[];
  for (var i = 0; i + 1 < value.length; i += 2) {
    out.add(int.parse(value.substring(i, i + 2), radix: 16));
  }
  return out;
}

/// Asia/Manila is UTC+8 with no daylight saving time.
const Duration manilaOffset = Duration(hours: 8);

/// Current instant expressed as a `DateTime` whose *fields* are Manila wall
/// clock time (tagged UTC so the fields are not shifted again).
DateTime nowManila() => toManila(DateTime.now());

/// Converts any instant to a `DateTime` carrying Manila wall clock fields.
DateTime toManila(DateTime instant) => instant.toUtc().add(manilaOffset);

/// Inverse of [toManila]: turns Manila wall clock fields back into the real
/// instant to persist. The fields are read as-is (no local-timezone step), so
/// the result is correct regardless of the machine's own timezone.
DateTime fromManila(DateTime manilaWallClock) => DateTime.utc(
  manilaWallClock.year,
  manilaWallClock.month,
  manilaWallClock.day,
  manilaWallClock.hour,
  manilaWallClock.minute,
  manilaWallClock.second,
  manilaWallClock.millisecond,
  manilaWallClock.microsecond,
).subtract(manilaOffset);

/// Parses an ISO-8601 timestamp; returns null when it cannot be understood.
DateTime? parseInstant(String? value) {
  if (value == null || value.isEmpty) return null;
  try {
    return DateTime.parse(value).toUtc();
  } catch (_) {
    return null;
  }
}

String iso(DateTime instant) => instant.toUtc().toIso8601String();

const List<String> weekDayNames = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const List<String> shortWeekDays = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

const List<String> shortMonths = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/// `1a`, `2p`, `12p` ... matching the day-period chart labels in the original.
String hourLabel(int hour) =>
    '${hour % 12 == 0 ? 12 : hour % 12}${hour < 12 ? 'a' : 'p'}';

/// `MMM d, y` using Manila wall clock fields.
String shortDate(DateTime manilaWallClock) =>
    '${shortMonths[manilaWallClock.month - 1]} ${manilaWallClock.day}, '
    '${manilaWallClock.year}';

/// `MMM d, y, h:mm a` using Manila wall clock fields, matching
/// `formatDateManila` in the original client.
String formatManila(DateTime instant) {
  final m = toManila(instant);
  var hour = m.hour % 12;
  if (hour == 0) hour = 12;
  final minute = m.minute.toString().padLeft(2, '0');
  final suffix = m.hour < 12 ? 'AM' : 'PM';
  return '${shortMonths[m.month - 1]} ${m.day}, ${m.year}, '
      '$hour:$minute $suffix';
}

/// Whole-day boundary helpers used by the history date filters.
DateTime manilaStartOfDay(String isoDate) {
  final parts = isoDate.split('-');
  if (parts.length != 3) return DateTime.fromMillisecondsSinceEpoch(0);
  return fromManila(
    DateTime(int.parse(parts[0]), int.parse(parts[1]), int.parse(parts[2])),
  );
}

Map<String, dynamic> asJson(Object? value) =>
    Map<String, dynamic>.from(value as Map);

/// `₱1,234.56` — the `en-PH` / PHP currency format the original produced with
/// `Intl.NumberFormat`.
String moneyCents(num cents) {
  final value = cents.round();
  final negative = value < 0;
  final abs = value.abs();
  final whole = (abs ~/ 100).toString().replaceAllMapped(
    RegExp(r'\B(?=(\d{3})+(?!\d))'),
    (match) => ',',
  );
  final fraction = (abs % 100).toString().padLeft(2, '0');
  return '${negative ? '-' : ''}₱$whole.$fraction';
}

List<Map<String, dynamic>> decodeList(Iterable<String> raw) => raw
    .map((entry) => Map<String, dynamic>.from(jsonDecode(entry) as Map))
    .toList();

String encode(Map<String, dynamic> value) => jsonEncode(value);
