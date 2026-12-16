import 'dart:convert';

import 'package:http/http.dart' as http;

import '../models/models.dart';
import 'store/store_contract.dart';
import 'store/store_io.dart'
    if (dart.library.js_interop) 'store/store_web.dart' as kv_store;
import 'repository.dart';

/// HTTP implementation of [InventoryRepository].
///
/// This is the "real backend" seam described in `README.md`: every method maps
/// to one of the suggested endpoints, so swapping `LocalRepository` for this
/// class (see `bootstrap()` in `app.dart`) moves the app onto a server without
/// touching a single screen.
///
/// The server is expected to expose the endpoints below:
///
/// | Method | Endpoint |
/// | --- | --- |
/// | login / logout / me | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
/// | accounts | `GET/POST /api/users`, `PATCH /api/users/{id}` |
/// | products | `GET/POST /api/businesses/{id}/products`, `PATCH/DELETE /api/products/{id}` |
/// | stock | `POST /api/products/{id}/stock-movements` |
/// | sales | `POST /api/businesses/{id}/sales` |
/// | history / reports / requests | `GET /api/businesses/{id}/history`, `/reports`, `/requests` |
/// | businesses | `GET/POST /api/businesses`, `PATCH /api/businesses/{id}` |
///
/// Authentication uses a bearer token issued by `/api/auth/login`.
class ApiRepository implements InventoryRepository {
  ApiRepository({required this.baseUrl, http.Client? client})
    : _client = client ?? http.Client();

  final String baseUrl;
  final http.Client _client;

  String? _token;
  final KeyValueStore _sessionStore = kv_store.createStore();
  AppData _data = AppData();
  User? _currentUser;
  String _activeBusinessId = 'townmart';

  Map<String, String> get _headers => {
    'Content-Type': 'application/json',
    if (_token != null) 'Authorization': 'Bearer $_token',
  };

  Uri _uri(String path) => Uri.parse('$baseUrl$path');

  // ------------------------------------------------------------- transport

  Future<Map<String, dynamic>> _post(
    String path,
    Map<String, dynamic> body,
  ) async {
    final response = await _client.post(
      _uri(path),
      headers: _headers,
      body: jsonEncode(body),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> _patch(
    String path,
    Map<String, dynamic> body,
  ) async {
    final response = await _client.patch(
      _uri(path),
      headers: _headers,
      body: jsonEncode(body),
    );
    return _decode(response);
  }

  Future<Map<String, dynamic>> _get(String path) async {
    final response = await _client.get(_uri(path), headers: _headers);
    return _decode(response);
  }

  Future<void> _delete(String path) async {
    final response = await _client.delete(_uri(path), headers: _headers);
    _decode(response);
  }

  Map<String, dynamic> _decode(http.Response response) {
    final body = response.body.isEmpty
        ? <String, dynamic>{}
        : (jsonDecode(response.body) as Map<String, dynamic>);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final message =
          body['error']?.toString() ??
          body['message']?.toString() ??
          'Request failed (${response.statusCode})';
      throw InventoryException(message);
    }
    return body;
  }

  // -------------------------------------------------------------- lifecycle

  @override
  Future<void> initialize() async {
    await _sessionStore.init();
    _token = _sessionStore.read('townmart_api_token');
    await _refreshAll();
  }

  Future<void> _refreshAll() async {
    if (_token == null || _token!.isEmpty) {
      _currentUser = null;
      _data.businesses = {};
      _data.users = [];
      return;
    }
    try {
      final me = await _get('/api/auth/me');
      final userJson = me['user'] as Map<String, dynamic>?;
      if (userJson != null) _currentUser = User.fromJson(userJson);
      final businessIds = _currentUser?.businessIds ?? const <String>[];
      _activeBusinessId = me['activeBusinessId'] as String? ??
          (businessIds.isNotEmpty ? businessIds.first : 'townmart');
    } catch (_) {
      _currentUser = null;
      _token = null;
      await _sessionStore.remove('townmart_api_token');
      _data.businesses = {};
      _data.users = [];
      return;
    }
    await _refreshBusinesses();
    if (_currentUser?.role == 'Admin' || _currentUser?.role == 'Owner') {
      await _refreshAccounts();
    } else {
      _data.users = [];
    }
    if (_currentUser != null) await _refreshActiveBusinessData();
  }

  Future<void> _refreshBusinesses() async {
    final body = await _get('/api/businesses');
    final list = (body['businesses'] as List<dynamic>?) ?? const [];
    _data.businesses = {
      for (final entry in list)
        (entry as Map<String, dynamic>)['id'] as String: Business.fromJson(
          entry,
        ),
    };
  }

  Future<void> _refreshAccounts() async {
    final body = await _get('/api/users');
    final list = (body['users'] as List<dynamic>?) ?? const [];
    _data.users = [
      for (final entry in list) User.fromJson(entry as Map<String, dynamic>),
    ];
  }

  Future<void> _refreshActiveBusinessData() async {
    final id = _activeBusinessId;
    if (!_data.businesses.containsKey(id)) return;
    final body = await _get('/api/businesses/$id');
    final updated = Business.fromJson(
      (body['business'] as Map<String, dynamic>?) ??
          (body as Map<String, dynamic>),
    );
    _data.businesses[id] = updated;
  }

  // ---------------------------------------------------------------- session

  @override
  User? get currentUser => _currentUser;

  @override
  String get activeBusinessId => _activeBusinessId;

  @override
  Future<User> login({
    required String username,
    required String password,
    String role = '',
    String workspace = '',
  }) async {
    final payload = <String, dynamic>{
      'username': username.trim(),
      'password': password,
    };
    if (workspace.trim().isNotEmpty) payload['workspace'] = workspace.trim();
    final body = await _post('/api/auth/login', payload);
    _token = body['token'] as String?;
    if (_token != null) await _sessionStore.write('townmart_api_token', _token!);
    final user = User.fromJson(body['user'] as Map<String, dynamic>);
    _currentUser = user;
    _activeBusinessId =
        (body['activeBusinessId'] as String?) ??
        (user.businessIds.isNotEmpty ? user.businessIds.first : 'townmart');
    await _refreshAll();
    return user;
  }

  @override
  Future<void> logout() async {
    try {
      await _post('/api/auth/logout', const {});
    } catch (_) {
      // Clearing the local session must never fail.
    }
    _token = null;
    await _sessionStore.remove('townmart_api_token');
    _currentUser = null;
  }

  @override
  Future<void> forgotPassword({
    required String email,
    required String username,
    required String newPassword,
  }) async {
    await _post('/api/auth/forgot-password', {
      'email': email.trim(),
      'username': username.trim(),
      'newPassword': newPassword,
    });
  }

  @override
  Future<void> changeOwnPassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    await _post('/api/auth/change-password', {
      'currentPassword': currentPassword,
      'newPassword': newPassword,
    });
  }

  @override
  Future<void> setActiveBusiness(String businessId) async {
    await _post('/api/session/business', {'businessId': businessId});
    _activeBusinessId = businessId;
    await _refreshActiveBusinessData();
  }

  // ------------------------------------------------------------------ reads

  @override
  AppData get data => _data;

  @override
  List<Business> businesses() =>
      _data.businesses.values.toList(growable: false);

  @override
  Business activeBusiness() {
    return _data.businesses[_activeBusinessId] ??
        _data.businesses['townmart'] ??
        _data.businesses.values.first;
  }

  @override
  List<Product> products(String businessId) =>
      _data.businesses[businessId]?.items ?? const <Product>[];

  @override
  List<HistoryEntry> history(String businessId) =>
      _data.businesses[businessId]?.history ?? const <HistoryEntry>[];

  @override
  List<Sale> sales(String businessId) =>
      _data.businesses[businessId]?.sales ?? const <Sale>[];

  @override
  List<StockRequest> requests(String businessId) =>
      _data.businesses[businessId]?.requests ?? const <StockRequest>[];

  @override
  List<User> accounts() =>
      _data.users.where((user) => user.role != 'Admin').toList(growable: false);

  @override
  Profile profile() => _data.profile;

  @override
  BusinessPreferences preferences(String businessId) =>
      _data.businesses[businessId]?.preferences ?? const BusinessPreferences();

  // --------------------------------------------------------------- products

  @override
  Future<Product> addProduct(ProductInput input) async {
    final body = await _post('/api/businesses/$_activeBusinessId/products', {
      'name': input.name,
      'category': input.category,
      'store': input.store,
      'quantity': input.quantity,
      'price': input.price,
      'photo': input.photo,
      'emoji': input.emoji,
      'barcode': input.barcode,
      'expiryDate': input.expiryDate,
    });
    await _refreshActiveBusinessData();
    return Product.fromJson(body['product'] as Map<String, dynamic>);
  }

  @override
  Future<Product> editProduct(String productId, ProductInput input) async {
    final body = await _patch('/api/products/$productId', {
      'name': input.name,
      'category': input.category,
      'store': input.store,
      'quantity': input.quantity,
      'price': input.price,
      'photo': input.photo,
      'emoji': input.emoji,
      'barcode': input.barcode,
    });
    await _refreshActiveBusinessData();
    return Product.fromJson(body['product'] as Map<String, dynamic>);
  }

  @override
  Future<void> addStock(
    String productId,
    int quantity,
    String expiryDate,
  ) async {
    await _post('/api/products/$productId/stock-movements', {
      'quantity': quantity,
      'direction': 'IN',
      'expiryDate': expiryDate,
    });
    await _refreshActiveBusinessData();
  }

  @override
  Future<void> adjustStock(
    String productId,
    int quantity,
    String direction,
  ) async {
    await _post('/api/products/$productId/stock-movements', {
      'quantity': quantity,
      'direction': direction,
    });
    await _refreshActiveBusinessData();
  }

  @override
  Future<int> removeExpiredStockBatch(
    String productId, {
    String? batchId,
  }) async {
    final now = DateTime.now();
    final today =
        '${now.year.toString().padLeft(4, '0')}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final res = await _post('/api/products/$productId/remove-expired', {
      'batchId': batchId ?? '',
      'today': today,
    });
    await _refreshActiveBusinessData();
    return (res['removedQuantity'] as num?)?.toInt() ?? 0;
  }

  @override
  Future<void> moveCatalogStock(
    String productId,
    int quantity,
    String direction,
  ) async {
    await _post('/api/products/$productId/catalog-movements', {
      'quantity': quantity,
      'direction': direction,
    });
    await _refreshActiveBusinessData();
  }

  @override
  Future<void> removeProducts(List<String> productIds) async {
    for (final id in productIds) {
      await _delete('/api/products/$id');
    }
    await _refreshActiveBusinessData();
  }

  // ------------------------------------------------------------------ sales

  @override
  Future<Sale> createSale(List<CartLine> lines) async {
    final body = await _post('/api/businesses/$_activeBusinessId/sales', {
      'items': [
        for (final line in lines) {'itemId': line.id, 'qty': line.quantity},
      ],
    });
    await _refreshActiveBusinessData();
    return Sale.fromJson(body['sale'] as Map<String, dynamic>);
  }

  // ------------------------------------------------------------- businesses

  @override
  Future<Business> createBusiness(
    String name,
    String accent, {
    String location = '',
    String businessType = 'Store',
  }) async {
    final body = await _post('/api/businesses', {
      'name': name,
      'baseName': name,
      'location': location.trim(),
      'businessType': businessType,
      'accent': accent,
    });
    await _refreshBusinesses();
    return Business.fromJson(body['business'] as Map<String, dynamic>);
  }

  @override
  Future<void> renameBusiness(String businessId, String name) async {
    await _patch('/api/businesses/$businessId', {'name': name});
    await _refreshBusinesses();
  }

  @override
  Future<List<HeldOrder>> listHeldOrders() async {
    final body = await _get('/api/held-orders');
    final list = (body['orders'] as List<dynamic>?) ?? const [];
    return list
        .map((e) => HeldOrder.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  @override
  Future<HeldOrder> saveHeldOrder({
    required String label,
    required String status,
    required List<Map<String, dynamic>> items,
    required int totalCents,
  }) async {
    final body = await _post('/api/held-orders', {
      'label': label,
      'status': status,
      'items': items,
      'totalCents': totalCents,
    });
    return HeldOrder.fromJson(
      Map<String, dynamic>.from(body['order'] as Map),
    );
  }

  @override
  Future<void> updateHeldOrder(
    String orderId, {
    required String status,
    String? voidReason,
  }) async {
    await _patch('/api/held-orders/$orderId', {
      'status': status,
      if (voidReason != null) 'voidReason': voidReason,
    });
  }

  @override
  Future<List<StaffSalesSummary>> staffSalesReport({String range = '30'}) async {
    final body = await _get('/api/reports/staff-sales?range=$range');
    final list = (body['staffSales'] as List<dynamic>?) ?? const [];
    return list
        .map(
          (e) => StaffSalesSummary.fromJson(
            Map<String, dynamic>.from(e as Map),
          ),
        )
        .where((s) {
          final r = s.role.trim().toLowerCase();
          return r == 'staff' || r == 'manager';
        })
        .toList();
  }

  // --------------------------------------------------------------- accounts

  @override
  Future<User> createStaffAccount(AccountInput input) async {
    final body = await _post('/api/users', {
      'name': input.name,
      'username': input.username,
      'email': input.email,
      'password': input.password,
      'role': input.role,
      'businessIds': input.businessIds,
    });
    await _refreshAccounts();
    return User.fromJson(body['user'] as Map<String, dynamic>);
  }

  @override
  Future<void> setAccountActive(String accountId, bool active) async {
    await _patch('/api/users/$accountId', {'active': active});
    await _refreshAccounts();
  }

  @override
  Future<void> resetStaffPassword(String accountId, String password) async {
    await _post('/api/users/$accountId/password-reset', {'password': password});
    await _refreshAccounts();
  }

  // --------------------------------------------------------------- requests

  @override
  Future<StockRequest> submitRequest(StockRequestInput input) async {
    final body = await _post('/api/businesses/$_activeBusinessId/requests', {
      'type': input.type,
      'details': input.details,
    });
    await _refreshActiveBusinessData();
    return StockRequest.fromJson(body['request'] as Map<String, dynamic>);
  }

  @override
  Future<void> resolveRequest(String requestId, String status) async {
    await _patch('/api/requests/$requestId', {'status': status});
    await _refreshActiveBusinessData();
  }

  // ------------------------------------------------------ profile/settings

  @override
  Future<void> saveProfile(Profile profile) async {
    await _patch('/api/profile', profile.toJson());
    _data.profile = profile;
  }

  @override
  Future<void> savePreferences(
    String businessId,
    BusinessPreferences prefs,
  ) async {
    await _patch('/api/businesses/$businessId/preferences', prefs.toJson());
    final business = _data.businesses[businessId];
    if (business != null) business.preferences = prefs;
  }

  // ------------------------------------------------------------------ reset

  @override
  Future<void> resetDemoData() async {
    throw InventoryException('Demo reset is not available for the shared Cloudflare database.');
  }

  /// Releases the underlying HTTP client.
  void dispose() => _client.close();
}
