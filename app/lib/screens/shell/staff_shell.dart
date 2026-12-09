import 'package:flutter/material.dart';

import '../../core/theme.dart';
import '../../state/app_controller.dart';
import '../../state/app_scope.dart';
import '../../widgets/common.dart';
import '../checkout_screen.dart';
import '../products_screen.dart';
import '../staff/staff_dashboard_screen.dart';
import '../staff/staff_request_screen.dart';
import '../staff/staff_settings_screen.dart';

/// Staff destinations matching web staff navigation uniformly.
enum StaffPage { inventory, request, checkout, products, settings }

/// Hosts the staff-facing screens and owns their navigation.
class StaffShell extends StatefulWidget {
  const StaffShell({super.key});

  @override
  State<StaffShell> createState() => _StaffShellState();
}

class _StaffShellState extends State<StaffShell> {
  StaffPage _page = StaffPage.inventory;

  void _go(StaffPage page) {
    if (_page == page) return;
    setState(() => _page = page);
  }

  List<String> get _navItems => const [
        'Dashboard',
        'Request',
        'Checkout',
        'On Display',
        'Settings',
      ];

  int get _selectedIndex => switch (_page) {
        StaffPage.inventory => 0,
        StaffPage.request => 1,
        StaffPage.checkout => 2,
        StaffPage.products => 3,
        StaffPage.settings => 4,
      };

  void _onSelect(int index) {
    _go(const [
      StaffPage.inventory,
      StaffPage.request,
      StaffPage.checkout,
      StaffPage.products,
      StaffPage.settings,
    ][index]);
  }

  @override
  Widget build(BuildContext context) {
    final controller = AppScope.of(context);
    return Scaffold(
      backgroundColor: AppColors.canvasDark,
      body: LayoutBuilder(
        builder: (context, constraints) {
          final narrow = constraints.maxWidth < 760;
          final width =
              constraints.maxWidth > 1168 ? 1168.0 : constraints.maxWidth;
          final rawHeight = constraints.maxHeight - (narrow ? 16 : 64);
          final frameHeight = rawHeight < 420 ? 420.0 : rawHeight;
          return Center(
            child: Padding(
              padding: EdgeInsets.symmetric(
                horizontal: narrow ? 8 : 24,
                vertical: narrow ? 8 : 32,
              ),
              child: SizedBox(
                width: width,
                height: frameHeight,
                child: Container(
                  clipBehavior: Clip.antiAlias,
                  decoration: BoxDecoration(
                    color: AppColors.staffFrame,
                    borderRadius: BorderRadius.circular(5),
                  ),
                  child: Column(
                    children: [
                      AppHeader(
                        brandName: controller.activeBusiness.name,
                        accent: controller.activeBusiness.accent,
                        onBrandTap: () => _go(StaffPage.inventory),
                        navItems: _navItems,
                        selectedIndex: _selectedIndex,
                        onSelect: _onSelect,
                        controls: _controls(controller),
                        height: 78,
                        margin: EdgeInsets.symmetric(
                          horizontal: narrow ? 10 : 30,
                        ),
                        padding: EdgeInsets.symmetric(
                          horizontal: narrow ? 6 : 15,
                        ),
                        brandFontSize: 14,
                      ),
                      Expanded(
                        child: SingleChildScrollView(
                          child: switch (_page) {
                            StaffPage.inventory => StaffDashboardScreen(
                                onNavigate: _go,
                              ),
                            StaffPage.request =>
                              StaffRequestScreen(onNavigate: _go),
                            StaffPage.checkout => const CheckoutScreen(),
                            StaffPage.products => const ProductsScreen(),
                            StaffPage.settings => const StaffSettingsScreen(),
                          },
                        ),
                      ),
                      const SleepyDevsCopyright(),
                    ],
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _controls(AppController controller) {
    final businesses = [
      for (final business in controller.visibleBusinesses)
        BusinessOption(id: business.id, name: business.name),
    ];
    return ContextControls(
      businesses: businesses,
      activeBusinessId: controller.activeBusinessId,
      onSwitch: (businessId) async {
        final error = await controller.switchBusiness(businessId);
        if (!mounted) return;
        if (error != null) {
          showAppToast(context, error);
          return;
        }
        checkoutCart.clear();
        showAppToast(context, 'Switched to ${controller.activeBusiness.name}');
      },
      onConfirmSwitch: (_) => _confirmSwitch(),
    );
  }

  Future<bool> _confirmSwitch() async {
    if (checkoutCart.count == 0) return true;
    final proceed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Switch business?'),
        content: const Text(
          'Switching businesses clears the current checkout. Continue?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('Continue'),
          ),
        ],
      ),
    );
    return proceed ?? false;
  }
}
