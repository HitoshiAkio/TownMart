import '../core/utils.dart';
import '../models/models.dart';

/// Demo business records, ported from `mock-data.js`.
class MockData {
  MockData._();

  static const businesses = <Map<String, String>>[
    {
      'id': 'townmart',
      'name': 'Town Mart',
      'createdAt': '2026-01-01T00:00:00.000Z',
      'accent': '#e77c1f',
    },
    {
      'id': 'tagpuan',
      'name': 'Tagpuan',
      'createdAt': '2026-01-01T00:00:00.000Z',
      'accent': '#71834e',
    },
  ];

  static const admin = <String, dynamic>{
    'id': 'admin-tm',
    'username': 'adminTM',
    'password': 'adminadmin123',
    'name': 'Admin Name',
    'email': 'admin@townmart.com',
    'role': 'Admin',
    'active': true,
    'businessIds': ['townmart', 'tagpuan'],
  };
}

const _defaultCategoryNames = <String>[
  'Dairy and Eggs',
  'Pasta',
  'Beverages',
  'Condiments & Sauces',
  'Cooking Essentials',
  'Cleaning Supplies',
  'Baby Products',
  'Baking Supplies',
  'Health and Wellness',
  'Other',
];

const _defaultProfile = Profile();

/// Seeds the demo businesses, admin account, and 28 days of sample sales.
///
/// This mirrors `seedData()` in `app.js` so a fresh install looks identical to
/// the original prototype.
AppData seedData() {
  final businesses = <String, Business>{};

  for (final businessJson in MockData.businesses) {
    final id = businessJson['id']!;
    final categories = _defaultCategoryNames
        .map((name) => Category(id: makeId(), businessId: id, name: name))
        .toList();

    final business = Business(
      id: id,
      name: businessJson['name']!,
      createdAt: businessJson['createdAt']!,
      accent: businessJson['accent']!,
      categories: categories,
      preferences: const BusinessPreferences(),
    );
    businesses[id] = business;
  }

  // Sample sale history: 28 days of plausible activity per business.
  final now = DateTime.now();
  final weekdays = <int>[2, 4, 6, 3, 5, 12, 8];

  for (final entry in businesses.entries) {
    final isTagpuan = entry.key == 'tagpuan';
    final names = isTagpuan
        ? const <_SeedProduct>[
            _SeedProduct('Pandesal', 25),
            _SeedProduct('Iced Latte', 120),
            _SeedProduct('Rice 5kg', 285),
          ]
        : const <_SeedProduct>[
            _SeedProduct('Iced Latte', 120),
            _SeedProduct('Coffee Beans', 390),
            _SeedProduct('Milk Tea', 95),
          ];

    final sales = <Sale>[];
    for (var day = 27; day >= 0; day--) {
      final date = DateTime(now.year, now.month, now.day - day, 9 + (day % 9), 15);
      // JavaScript's `(getDay() + 6) % 7` maps Monday -> 0 ... Sunday -> 6.
      final index = (date.weekday + 6) % 7;
      final product = names[(day + index) % names.length];
      final qty = weekdays[index] + (day % 4);
      final unitCents = (product.price * 100).round();
      final totalCents = unitCents * qty;

      sales.add(Sale(
        id: makeId(),
        businessId: entry.key,
        userId: 'demo',
        userName: 'Demo Sales',
        role: 'Admin',
        timestamp: date.toUtc().toIso8601String(),
        items: [
          SaleItem(
            itemId: 'demo-${product.name}',
            nameSnapshot: product.name,
            unitPriceCents: unitCents,
            qty: qty,
            subtotalCents: totalCents,
            unitPriceSnapshot: product.price.toDouble(),
            subtotal: totalCents / 100,
          ),
        ],
        totalCents: totalCents,
        total: totalCents / 100,
        demo: true,
      ));
    }

    final existing = entry.value;
    businesses[entry.key] = Business(
      id: existing.id,
      name: existing.name,
      createdAt: existing.createdAt,
      accent: existing.accent,
      categories: existing.categories,
      items: const [],
      sales: sales,
      stockMovements: const [],
      history: const [],
      requests: const [],
      preferences: existing.preferences,
    );
  }

  return AppData(
    version: 2,
    businesses: businesses,
    users: [User.fromJson(MockData.admin)],
    profile: _defaultProfile,
  );
}

class _SeedProduct {
  const _SeedProduct(this.name, this.price);

  final String name;
  final int price;
}
