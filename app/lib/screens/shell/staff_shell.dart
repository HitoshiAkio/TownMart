import 'package:flutter/material.dart';

import '../../core/theme.dart';
import '../../models/models.dart';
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
  StaffPage? _page;

  List<StaffPage> _allowedPages(User? user) {
    final pages = <StaffPage>[];
    final hasInv = user?.hasInventoryAccess ?? true;
    final hasCheckout = user?.hasPerm('canCheckout') ?? true;
    if (hasInv) {
      pages.add(StaffPage.inventory);
      pages.add(StaffPage.request);
    }
    if (hasCheckout) {
      pages.add(StaffPage.checkout);
    }
    if (hasInv) {
      pages.add(StaffPage.products);
    }
    pages.add(StaffPage.settings);
    return pages;
  }

  String _labelFor(StaffPage page) => switch (page) {
        StaffPage.inventory => 'Dashboard',
        StaffPage.request => 'Request',
        StaffPage.checkout => 'Checkout',
        StaffPage.products => 'On Display',
        StaffPage.settings => 'Settings',
      };

  void _go(StaffPage page) {
    if (_page == page) return;
    setState(() => _page = page);
  }

  @override
  Widget build(BuildContext context) {
    final controller = AppScope.of(context);
    final allowed = _allowedPages(controller.currentUser);
    final activePage = (_page != null && allowed.contains(_page))
        ? _page!
        : allowed.first;
    final navItems = allowed.map(_labelFor).toList(growable: false);
    final selectedIndex = allowed.indexOf(activePage);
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
                        onBrandTap: () => _go(allowed.first),
                        navItems: navItems,
                        selectedIndex: selectedIndex,
                        onSelect: (index) => _go(allowed[index]),
                        // Staff workspace isolation: no in-app workspace switcher.
                        controls: null,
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
                          child: switch (activePage) {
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
}
