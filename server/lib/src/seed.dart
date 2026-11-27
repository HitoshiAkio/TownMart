import 'passwords.dart';
import 'permissions.dart';
import 'store.dart';
import 'util.dart';

/// Seeds the two demo businesses, the admin account, and 28 days of demo
/// sales the first time the server starts. Mirrors `seedData()` in the browser
/// prototype so a fresh install looks identical to the original demo.
Future<void> seedIfEmpty(Store store) async {
  if (store.all(store.users).isNotEmpty) return;

  final businesses = <Map<String, dynamic>>[
    {
      'id': 'townmart',
      'name': 'Town Mart',
      'createdAt': '2026-01-01T00:00:00.000Z',
      'accent': '#e77c1f',
      'sortOrder': 0,
    },
    {
      'id': 'tagpuan',
      'name': 'Tagpuan',
      'createdAt': '2026-01-01T00:00:00.000Z',
      'accent': '#71834e',
      'sortOrder': 1,
    },
  ];

  for (final business in businesses) {
    final id = business['id'] as String;
    store.put(store.businesses, id, {
      ...business,
      'categories': [
        for (final name in seedCategories)
          {'id': newId(), 'businessId': id, 'name': name},
      ],
      'items': <Object>[],
      'sales': <Object>[],
      'stockMovements': <Object>[],
      'history': <Object>[],
      'requests': <Object>[],
      'preferences': {'compactCards': false, 'lowStockThreshold': 5},
    });
    for (final sale in _demoSales(id)) {
      store.put(store.sales, sale['id'] as String, sale);
    }
  }

  store.put(store.users, 'admin-tm', {
    'id': 'admin-tm',
    'username': 'adminTM',
    'password': hashPassword('adminadmin123'),
    'name': 'Admin Name',
    'email': 'admin@townmart.com',
    'role': 'Admin',
    'active': true,
    'businessIds': ['townmart', 'tagpuan'],
  });

  store.saveProfile({
    'name': 'Admin Name',
    'email': 'admin@townmart.com',
    'photo': '',
  });
}

/// 28 days of seeded sales, generated against Manila wall clock time exactly
/// like the original `seedData()` loop.
List<Map<String, dynamic>> _demoSales(String businessId) {
  final names = businessId == 'tagpuan'
      ? const [
          {'name': 'Pandesal', 'price': 25},
          {'name': 'Iced Latte', 'price': 120},
          {'name': 'Rice 5kg', 'price': 285},
        ]
      : const [
          {'name': 'Iced Latte', 'price': 120},
          {'name': 'Coffee Beans', 'price': 390},
          {'name': 'Milk Tea', 'price': 95},
        ];
  const weekdays = [2, 4, 6, 3, 5, 12, 8];

  final today = nowManila();
  final startOfToday = DateTime(today.year, today.month, today.day);
  final sales = <Map<String, dynamic>>[];

  for (var day = 27; day >= 0; day--) {
    final date = startOfToday.subtract(Duration(days: day));
    final wallClock = DateTime(
      date.year,
      date.month,
      date.day,
      9 + (day % 9),
      15,
      0,
      0,
    );
    // Monday == 0 ... Sunday == 6, matching `(date.getDay() + 6) % 7`.
    final index = wallClock.weekday - 1;
    final product = names[(day + index) % names.length];
    final qty = weekdays[index] + (day % 4);
    final unitPriceCents = ((product['price'] as num) * 100).round();
    final totalCents = unitPriceCents * qty;
    final id = newId();
    sales.add({
      'id': id,
      'businessId': businessId,
      'userId': 'demo',
      'userName': 'Demo Sales',
      'role': 'Admin',
      'timestamp': iso(fromManila(wallClock)),
      'items': [
        {
          'itemId': 'demo-${product['name']}',
          'nameSnapshot': product['name'],
          'unitPriceCents': unitPriceCents,
          'qty': qty,
          'subtotalCents': totalCents,
        },
      ],
      'totalCents': totalCents,
      'demo': true,
    });
  }
  return sales;
}
