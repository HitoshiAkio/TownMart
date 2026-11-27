/// Money and date formatting shared by every screen.
///
/// The browser prototype used `Intl.NumberFormat('en-PH', {currency: PHP})`
/// and `Asia/Manila` date formatting; these helpers reproduce both without
/// needing runtime locale data.
library;

const List<String> _months = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const List<String> _monthsLong = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const List<String> _weekdaysLong = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
];

const Duration _manilaOffset = Duration(hours: 8);

/// Any instant expressed with Manila wall-clock fields (tagged UTC).
DateTime toManila(DateTime instant) => instant.toUtc().add(_manilaOffset);

/// Manila wall-clock fields converted back to the real instant.
DateTime fromManila(DateTime wall) => DateTime.utc(
      wall.year, wall.month, wall.day, wall.hour, wall.minute, wall.second,
      wall.millisecond, wall.microsecond,
    ).subtract(_manilaOffset);

DateTime nowManila() => toManila(DateTime.now());

DateTime? parseInstant(String? value) {
  if (value == null || value.isEmpty) return null;
  try {
    return DateTime.parse(value).toUtc();
  } catch (_) {
    return null;
  }
}

/// `₱1,234.56`
String money(num cents) {
  final value = cents.round();
  final negative = value < 0;
  final abs = value.abs();
  final whole = (abs ~/ 100).toString().replaceAllMapped(
        RegExp(r'\B(?=(\d{3})+(?!\d))'),
        (m) => ',',
      );
  final fraction = (abs % 100).toString().padLeft(2, '0');
  return '${negative ? '-' : ''}₱$whole.$fraction';
}

String _two(int value) => value.toString().padLeft(2, '0');

/// `Nov 23, 2026, 3:15 PM` — matches `formatDateManila`.
String formatDateTime(String? iso) {
  final at = parseInstant(iso);
  if (at == null) return '—';
  final m = toManila(at);
  var hour = m.hour % 12;
  if (hour == 0) hour = 12;
  final suffix = m.hour < 12 ? 'AM' : 'PM';
  return '${_months[m.month - 1]} ${m.day}, ${m.year}, '
      '$hour:${_two(m.minute)} $suffix';
}

/// `Nov 23, 2026`
String formatDate(String? iso) {
  final at = parseInstant(iso);
  if (at == null) return '—';
  final m = toManila(at);
  return '${_months[m.month - 1]} ${m.day}, ${m.year}';
}

/// Short weekday label (`Mon` .. `Sun`) for Manila wall clock.
String shortWeekday(DateTime manilaWall) =>
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][manilaWall.weekday - 1];

String longWeekday(int weekdayIndex) => _weekdaysLong[weekdayIndex];

String monthName(int month) => _monthsLong[month - 1];

/// `MMM d, y` used inside charts and range captions.
String shortDate(DateTime manilaWall) =>
    '${_months[manilaWall.month - 1]} ${manilaWall.day}, ${manilaWall.year}';

/// `1a`, `2p`, `12p` ... hour bucket labels for the day report.
String hourLabel(int hour) =>
    '${hour % 12 == 0 ? 12 : hour % 12}${hour < 12 ? 'a' : 'p'}';

/// Initials used by the avatar circles (`A`, `AC` ...).
String initials(String name) {
  final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty);
  if (parts.isEmpty) return '?';
  if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
  return (parts.first.substring(0, 1) + parts.last.substring(0, 1))
      .toUpperCase();
}

/// `2026-11-23` (Manila) for `<input type="date">` style filters.
String isoDateOf(DateTime instant) {
  final m = toManila(instant);
  return '${m.year}-${_two(m.month)}-${_two(m.day)}';
}
