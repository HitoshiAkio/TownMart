import 'store.dart';
import 'util.dart';

/// Server-side aggregation for the admin **Reports** tab.
///
/// Buckets, totals and the top-selling ranking are all computed here so the
/// client only renders numbers (the README's "aggregate server-side"
/// requirement).
Map<String, dynamic> buildReport(
  Store store,
  String businessId,
  String period,
  int offset,
) {
  final normalized = ['day', 'week', 'month', 'year'].contains(period)
      ? period
      : 'week';

  final today = nowManila();
  final startOfToday = DateTime(today.year, today.month, today.day);

  DateTime start;
  DateTime end;
  late final List<String> bucketLabels;

  switch (normalized) {
    case 'day':
      final startWall = startOfToday.add(Duration(days: offset));
      start = fromManila(startWall);
      end = fromManila(startWall.add(const Duration(days: 1)));
      bucketLabels = [for (var hour = 0; hour < 24; hour++) hourLabel(hour)];
    case 'week':
      // Monday-first week, matching `(date.getDay() + 6) % 7`.
      final monday = startOfToday.subtract(Duration(days: today.weekday - 1));
      final startWall = monday.add(Duration(days: offset * 7));
      start = fromManila(startWall);
      end = fromManila(startWall.add(const Duration(days: 7)));
      bucketLabels = List.of(shortWeekDays);
    case 'month':
      final startWall = DateTime(today.year, today.month + offset, 1);
      final endWall = DateTime(startWall.year, startWall.month + 1, 1);
      start = fromManila(startWall);
      end = fromManila(endWall);
      final daysInMonth = DateTime(endWall.year, endWall.month, 0).day;
      bucketLabels = [for (var day = 1; day <= daysInMonth; day++) '$day'];
    default:
      final startWall = DateTime(today.year + offset, 1, 1);
      final endWall = DateTime(startWall.year + 1, 1, 1);
      start = fromManila(startWall);
      end = fromManila(endWall);
      bucketLabels = List.of(shortMonths);
  }

  final sales = store.whereBusiness(store.sales, businessId).where((sale) {
    final at = parseInstant('${sale['timestamp']}');
    return at != null && !at.isBefore(start) && at.isBefore(end);
  }).toList();

  final totalSalesCents = sales.fold<int>(
    0,
    (sum, sale) => sum + amountCents(sale),
  );
  final orderCount = sales.map((s) => '${s['id']}').toSet().length;
  final averageOrderCents = orderCount == 0 ? 0 : totalSalesCents ~/ orderCount;

  final current = offset == 0;
  final rangeLabel = current
      ? 'This $normalized'
      : '${shortDate(toManila(start))} – '
            '${shortDate(toManila(end.subtract(const Duration(seconds: 1))))}';

  // --- top selling -------------------------------------------------------
  final totals = <String, Map<String, dynamic>>{};
  for (final sale in sales) {
    for (final line in _linesOf(sale)) {
      final name = '${line['nameSnapshot'] ?? 'Product'}';
      final id = '${line['itemId'] ?? name}';
      final qty = _intOf(line['qty'], fallback: 1);
      final entry = totals.putIfAbsent(
        id,
        () => {'id': id, 'name': name, 'quantity': 0, 'amountCents': 0},
      );
      entry['quantity'] = (entry['quantity'] as int) + qty;
      entry['amountCents'] = (entry['amountCents'] as int) + _lineCents(line);
    }
  }
  final ranked = totals.values.toList()
    ..sort((a, b) {
      final byQty = (b['quantity'] as int).compareTo(a['quantity'] as int);
      if (byQty != 0) return byQty;
      return (b['amountCents'] as int).compareTo(a['amountCents'] as int);
    });
  final topSelling = <Map<String, dynamic>>[];
  for (var i = 0; i < ranked.length && i < 8; i++) {
    topSelling.add({
      'rank': i + 1,
      'name': ranked[i]['name'],
      'quantity': ranked[i]['quantity'],
      'amountCents': ranked[i]['amountCents'],
    });
  }

  // --- buckets -----------------------------------------------------------
  final bucketTotals = List<int>.filled(bucketLabels.length, 0);
  for (final sale in sales) {
    final at = parseInstant('${sale['timestamp']}');
    if (at == null) continue;
    final wall = toManila(at);
    final int index = switch (normalized) {
      'day' => wall.hour,
      'week' => wall.weekday - 1,
      'month' => wall.day - 1,
      _ => wall.month - 1,
    };
    if (index >= 0 && index < bucketTotals.length) {
      bucketTotals[index] += amountCents(sale);
    }
  }

  return {
    'period': normalized,
    'periodLabel': rangeLabel,
    'caption': current ? 'Sales this $normalized' : 'Sales for $rangeLabel',
    'canGoNext': offset < 0,
    'totalSalesCents': totalSalesCents,
    'orderCount': orderCount,
    'summaryText': sales.isNotEmpty
        ? 'Average order value: ${moneyCents(averageOrderCents)}'
        : 'No checkout sales recorded for this period yet.',
    'topSelling': topSelling,
    'buckets': [
      for (var i = 0; i < bucketLabels.length; i++)
        {'label': bucketLabels[i], 'totalCents': bucketTotals[i]},
    ],
    'hasSales': sales.isNotEmpty,
  };
}

/// "Which weekday does this product sell best on?" for the Best Day chart.
Map<String, dynamic> buildBestDay(
  Store store,
  String businessId,
  String range,
) {
  final sales = store.whereBusiness(store.sales, businessId);
  final now = DateTime.now().toUtc();
  final normalized = ['7', '30', 'month', 'all'].contains(range) ? range : '30';

  final DateTime? start = switch (normalized) {
    '7' => now.subtract(const Duration(days: 7)),
    '30' => now.subtract(const Duration(days: 30)),
    _ => null,
  };
  final manilaNow = nowManila();

  final filtered = sales.where((sale) {
    final at = parseInstant('${sale['timestamp']}');
    if (at == null) return false;
    if (start != null && at.isBefore(start)) return false;
    if (normalized == 'month') {
      final wall = toManila(at);
      return wall.month == manilaNow.month && wall.year == manilaNow.year;
    }
    return true;
  }).toList();

  final totals = <String, Map<String, dynamic>>{};
  for (final sale in filtered) {
    final at = parseInstant('${sale['timestamp']}');
    if (at == null) continue;
    final dayIndex = toManila(at).weekday - 1; // Monday == 0
    for (final line in _linesOf(sale)) {
      final name = '${line['nameSnapshot'] ?? 'Product'}';
      final id = '${line['itemId'] ?? name}';
      final qty = _intOf(line['qty'], fallback: 1);
      final entry = totals.putIfAbsent(
        id,
        () => {'id': id, 'name': name, 'days': List<int>.filled(7, 0)},
      );
      final days = entry['days'] as List<int>;
      days[dayIndex] += qty;
    }
  }

  final products = totals.values.toList()
    ..sort((a, b) {
      final sumA = (a['days'] as List<int>).fold<int>(0, (x, y) => x + y);
      final sumB = (b['days'] as List<int>).fold<int>(0, (x, y) => x + y);
      return sumB.compareTo(sumA);
    });

  return {
    'products': products.take(5).toList(),
    'hasSales': filtered.isNotEmpty,
  };
}

// ------------------------------------------------------------------ helpers

int amountCents(Map<String, dynamic> sale) {
  if (sale['totalCents'] is int) return sale['totalCents'] as int;
  final items = sale['items'];
  if (items is List) {
    var sum = 0;
    for (final raw in items) {
      if (raw is Map) {
        sum += _lineCents(Map<String, dynamic>.from(raw));
      }
    }
    return sum;
  }
  final total = num.tryParse('${sale['total'] ?? sale['amount'] ?? 0}') ?? 0;
  return (total * 100).round();
}

int _lineCents(Map<String, dynamic> line) {
  if (line['subtotalCents'] is int) return line['subtotalCents'] as int;
  final subtotal =
      num.tryParse('${line['subtotal'] ?? line['total'] ?? 0}') ?? 0;
  return (subtotal * 100).round();
}

List<Map<String, dynamic>> _linesOf(Map<String, dynamic> sale) {
  final items = sale['items'];
  if (items is List && items.isNotEmpty) {
    return [
      for (final raw in items)
        if (raw is Map) Map<String, dynamic>.from(raw),
    ];
  }
  return [
    {
      'itemId': sale['productId'],
      'nameSnapshot': sale['productName'] ?? sale['name'] ?? 'Product',
      'qty': sale['quantity'] ?? 1,
    },
  ];
}

int _intOf(Object? value, {required int fallback}) =>
    num.tryParse('$value')?.toInt() ?? fallback;
