import 'dart:convert';
import 'dart:io';

import 'package:hive/hive.dart';

import 'util.dart';

/// Thin persistence layer over Hive.
///
/// Hive is used instead of the browser's `localStorage`: it is an embedded,
/// on-disk key/value database with the same "works offline, no server process
/// required" behaviour, but the data lives outside the client and can be read
/// by the API server only.
class Store {
  late final Box<String> businesses;
  late final Box<String> users;
  late final Box<String> products;
  late final Box<String> sales;
  late final Box<String> movements;
  late final Box<String> history;
  late final Box<String> requests;
  late final Box<String> sessions;
  late final Box<String> ownerSessions;
  late final Box<String> meta;

  /// Opens (and creates when missing) the database inside [directory].
  Future<void> open(String directory) async {
    final dir = Directory(directory);
    if (!dir.existsSync()) dir.createSync(recursive: true);
    Hive.init(directory);
    businesses = await Hive.openBox<String>('businesses');
    users = await Hive.openBox<String>('users');
    products = await Hive.openBox<String>('products');
    sales = await Hive.openBox<String>('sales');
    movements = await Hive.openBox<String>('movements');
    history = await Hive.openBox<String>('history');
    requests = await Hive.openBox<String>('requests');
    sessions = await Hive.openBox<String>('sessions');
    ownerSessions = await Hive.openBox<String>('ownerSessions');
    meta = await Hive.openBox<String>('meta');
  }

  Future<void> close() async => Hive.close();

  // --- generic record helpers -------------------------------------------

  List<Map<String, dynamic>> all(Box<String> box) => decodeList(box.values);

  Map<String, dynamic>? byId(Box<String> box, String id) {
    final raw = box.get(id);
    if (raw == null) return null;
    return Map<String, dynamic>.from(jsonDecode(raw) as Map);
  }

  void put(Box<String> box, String id, Map<String, dynamic> record) {
    box.put(id, encode(record));
  }

  void remove(Box<String> box, String id) => box.delete(id);

  List<Map<String, dynamic>> whereBusiness(
    Box<String> box,
    String businessId,
  ) => all(box).where((row) => row['businessId'] == businessId).toList();

  // --- convenience accessors --------------------------------------------

  Map<String, dynamic>? business(String id) => byId(businesses, id);

  Map<String, dynamic>? user(String id) => byId(users, id);

  Map<String, dynamic>? session(String token) => byId(sessions, token);

  /// Owner-console sessions are kept separate from user sessions so a normal
  /// Admin login token can never call owner-only endpoints.
  Map<String, dynamic>? ownerSession(String token) =>
      byId(ownerSessions, token);

  /// Profile blob shared by the admin panel (name / email / avatar).
  Map<String, dynamic> profile() =>
      byId(meta, 'profile') ?? {'name': 'Admin Name', 'email': '', 'photo': ''};

  void saveProfile(Map<String, dynamic> value) => put(meta, 'profile', value);

  Map<String, dynamic> preferences(String businessId) {
    final stored = business(businessId)?['preferences'];
    return {
      'compactCards': false,
      'lowStockThreshold': 5,
      if (stored is Map) ...Map<String, dynamic>.from(stored),
    };
  }

  /// Appends an immutable audit-history row.
  void appendHistory({
    required String businessId,
    required String userId,
    required String userName,
    required String role,
    required String action,
    required String details,
    DateTime? timestamp,
  }) {
    final id = newId();
    put(history, id, {
      'id': id,
      'businessId': businessId,
      'userId': userId,
      'userName': userName,
      'role': role,
      'action': action,
      'details': details,
      'timestamp': iso(timestamp ?? DateTime.now()),
    });
  }

  void recordStockMovement({
    required String businessId,
    required String itemId,
    required String direction,
    required int quantity,
    required String userId,
    required String userName,
    required String role,
  }) {
    final id = newId();
    put(movements, id, {
      'id': id,
      'businessId': businessId,
      'itemId': itemId,
      'direction': direction,
      'quantity': quantity,
      'userId': userId,
      'userName': userName,
      'role': role,
      'timestamp': iso(DateTime.now()),
    });
  }
}
