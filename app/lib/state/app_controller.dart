import 'package:flutter/foundation.dart';

import '../data/repository.dart';
import '../models/models.dart';

/// App-wide state holder.
///
/// Wraps an [InventoryRepository] (local storage by default, HTTP when a server
/// base URL is configured) and notifies the UI after every successful mutation.
class AppController extends ChangeNotifier {
  AppController(this._repo);

  final InventoryRepository _repo;
  bool _initialised = false;

  InventoryRepository get repo => _repo;
  bool get initialised => _initialised;

  User? get currentUser => _repo.currentUser;
  bool get isLoggedIn => currentUser != null;
  bool get isAdmin => currentUser?.isAdmin ?? false;
  String get activeBusinessId => _repo.activeBusinessId;
  Business get activeBusiness => _repo.activeBusiness();
  Profile get profile => _repo.profile();

  /// Businesses the signed-in user may switch into.
  List<Business> get visibleBusinesses {
    final user = currentUser;
    if (user == null) return const <Business>[];
    if (user.isAdmin) return _repo.businesses();
    return _repo
        .businesses()
        .where((business) => user.businessIds.contains(business.id))
        .toList(growable: false);
  }

  Future<void> initialise() async {
    await _repo.initialize();
    _initialised = true;
    notifyListeners();
  }

  /// Notifies listeners after a mutation performed outside [run].
  void refresh() => notifyListeners();

  /// Runs [action], refreshes the UI on success and returns a user-facing error
  /// message on failure (or `null` on success).
  Future<String?> run(Future<Object?> Function() action) async {
    try {
      await action();
      notifyListeners();
      return null;
    } on InventoryException catch (error) {
      return error.message;
    } catch (error) {
      return error.toString();
    }
  }

  Future<String?> login({
    required String username,
    required String password,
    String role = '',
    String workspace = '',
  }) => run(
    () => _repo.login(
      username: username,
      password: password,
      role: role,
      workspace: workspace,
    ),
  );

  Future<void> logout() async {
    await _repo.logout();
    notifyListeners();
  }

  Future<String?> switchBusiness(String businessId) =>
      run(() => _repo.setActiveBusiness(businessId));
}
