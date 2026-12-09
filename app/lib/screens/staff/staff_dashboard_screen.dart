import 'package:flutter/material.dart';

import '../../core/categories.dart';
import '../../core/expiry.dart';
import '../../core/theme.dart';
import '../../core/utils.dart';
import '../../models/models.dart';
import '../../state/app_scope.dart';
import '../../widgets/common.dart';
import '../products_screen.dart';
import '../shell/staff_shell.dart';

/// Staff Dashboard: uniform with Owner Dashboard (compact clickable Stock Watch pills
/// with circle counts, NO performance card, big red NO STOCK label, stacked Add Stock
/// and Move/Stock action buttons with icons).
class StaffDashboardScreen extends StatefulWidget {
  const StaffDashboardScreen({super.key, required this.onNavigate});
  final void Function(StaffPage) onNavigate;
  @override
  State<StaffDashboardScreen> createState() => _StaffDashboardScreenState();
}

class _StaffDashboardScreenState extends State<StaffDashboardScreen> {
  String _query = '';
  String _category = '';

  @override
  Widget build(BuildContext context) {
    final c = AppScope.of(context);
    final allProducts = c.repo.products(c.activeBusinessId);
    final prefs = c.repo.preferences(c.activeBusinessId);
    final products = allProducts.where((p) {
      final matchesQuery = '${p.name} ${p.category}'
          .toLowerCase()
          .contains(_query.toLowerCase());
      final matchesCat = _category.isEmpty || p.category == _category;
      return matchesQuery && matchesCat;
    }).toList();

    final expiring = expiringBatches(allProducts, withinDays: 30)
        .map((e) => e.product)
        .toSet()
        .toList();
    final runningOut = <Product>[];
    final outOfStock = <Product>[];
    for (final p in allProducts) {
      final limit = p.lowStockThreshold ?? prefs.lowStockThreshold;
      if (p.quantity == 0) {
        outOfStock.add(p);
      } else if (p.quantity <= limit) {
        runningOut.add(p);
      }
    }

    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              _watchPill(
                title: 'Nearing Expiry',
                subtitle: expiring.isEmpty
                    ? 'All stock in date'
                    : '${expiring.first.name} needs watch',
                count: expiring.length,
                badgeColor: expiring.isEmpty
                    ? const Color(0xFF16a34a)
                    : const Color(0xFFea580c),
                onTap: () => _showWatchDialog('Nearing Expiry', expiring),
              ),
              _watchPill(
                title: 'Running Out',
                subtitle: runningOut.isEmpty
                    ? 'No low-stock items'
                    : '${runningOut.first.name} (${runningOut.first.quantity} left)',
                count: runningOut.length,
                badgeColor: runningOut.isEmpty
                    ? const Color(0xFF16a34a)
                    : const Color(0xFFea580c),
                onTap: () => _showWatchDialog('Running Out Products', runningOut),
              ),
              _watchPill(
                title: 'Out of Stock',
                subtitle: outOfStock.isEmpty
                    ? 'All items in stock'
                    : '${outOfStock.first.name} is out',
                count: outOfStock.length,
                badgeColor: outOfStock.isEmpty
                    ? const Color(0xFF16a34a)
                    : const Color(0xFFdc2626),
                onTap: () => _showWatchDialog('Out of Stock Products', outOfStock),
              ),
            ],
          ),
          const SizedBox(height: 18),
          const Text(
            'STORE OVERVIEW',
            style: TextStyle(
              fontSize: 10,
              color: AppColors.muted,
              letterSpacing: 1,
            ),
          ),
          Text(
            'Dashboard (${allProducts.length})',
            style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              SizedBox(
                width: 220,
                child: TextField(
                  decoration: const InputDecoration(
                    prefixIcon: Icon(Icons.search, size: 18),
                    hintText: 'Search inventory',
                    isDense: true,
                  ),
                  onChanged: (v) => setState(() => _query = v),
                ),
              ),
              SizedBox(
                width: 190,
                child: DropdownButtonFormField<String>(
                  value: _category,
                  isDense: true,
                  decoration: const InputDecoration(isDense: true),
                  items: [
                    const DropdownMenuItem(
                      value: '',
                      child: Text('All Categories'),
                    ),
                    for (final cat in kProductCategories)
                      DropdownMenuItem(value: cat, child: Text(cat)),
                  ],
                  onChanged: (v) => setState(() => _category = v ?? ''),
                ),
              ),
              ElevatedButton.icon(
                onPressed: _addProduct,
                icon: const Icon(Icons.add, size: 16),
                label: const Text('Add to Products'),
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (products.isEmpty)
            const EmptyState(
              title: 'No products available',
              message: 'Products in this business will appear here.',
              icon: Icons.inventory_2_outlined,
            )
          else
            Wrap(
              spacing: 12,
              runSpacing: 12,
              children: [
                for (var i = 0; i < products.length; i++)
                  _productCard(products[i], i + 1),
              ],
            ),
        ],
      ),
    );
  }

  Widget _watchPill({
    required String title,
    required String subtitle,
    required int count,
    required Color badgeColor,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        width: 240,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFe5dacd)),
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'STOCK WATCH',
                    style: TextStyle(
                      fontSize: 9,
                      fontWeight: FontWeight.w700,
                      color: AppColors.muted,
                    ),
                  ),
                  Text(
                    title,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Text(
                    subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 11, color: AppColors.muted),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Container(
              width: 34,
              height: 34,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: badgeColor,
                shape: BoxShape.circle,
              ),
              child: Text(
                '$count',
                style: const TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w800,
                  fontSize: 13,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showWatchDialog(String title, List<Product> items) async {
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('$title (${items.length})'),
        content: SizedBox(
          width: 340,
          child: items.isEmpty
              ? const Text('No products in this list right now.')
              : ListView.builder(
                  shrinkWrap: true,
                  itemCount: items.length,
                  itemBuilder: (_, idx) {
                    final item = items[idx];
                    return ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      title: Text(item.name),
                      subtitle: Text(item.category),
                      trailing: Text(
                        item.quantity < 1 ? 'NO STOCK' : '${item.quantity} left',
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          color: item.quantity < 1
                              ? const Color(0xFFdc2626)
                              : AppColors.ink,
                        ),
                      ),
                    );
                  },
                ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  Future<void> _addProduct() async {
    final saved = await showDialog<bool>(
      context: context,
      builder: (context) => const ProductDialog(),
    );
    if (saved == true && mounted) {
      showAppToast(context, 'Product added to inventory.');
    }
  }

  Widget _productCard(Product product, int index) {
    final noStock = product.quantity < 1;
    final code = 'TM-${index.toString().padLeft(3, '0')}';
    final provider = photoProvider(product.photo);
    return SizedBox(
      width: 220,
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                code,
                style: const TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  color: AppColors.muted,
                ),
              ),
              const SizedBox(height: 8),
              Container(
                height: 110,
                decoration: BoxDecoration(
                  color: const Color(0xFFf2f5f8),
                  borderRadius: BorderRadius.circular(10),
                  image: provider != null
                      ? DecorationImage(image: provider, fit: BoxFit.cover)
                      : null,
                ),
                alignment: Alignment.center,
                child: provider == null
                    ? const Icon(Icons.inventory_2_outlined, size: 32, color: AppColors.muted)
                    : null,
              ),
              const SizedBox(height: 8),
              Text(
                product.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
              ),
              Text(
                moneyCents(product.priceCents),
                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
              ),
              const SizedBox(height: 6),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: noStock
                      ? const Color(0xFFfee2e2)
                      : const Color(0xFFe9f7e9),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  noStock ? 'NO STOCK' : '${product.quantity} in stock',
                  style: TextStyle(
                    fontSize: noStock ? 13 : 11,
                    fontWeight: FontWeight.w800,
                    color: noStock
                        ? const Color(0xFFdc2626)
                        : const Color(0xFF2a7740),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              ElevatedButton.icon(
                onPressed: () => _adjust(product, 'IN'),
                icon: const Icon(Icons.add, size: 15),
                label: const Text('Add Stock'),
              ),
              const SizedBox(height: 6),
              OutlinedButton.icon(
                onPressed: product.quantity > 0
                    ? () => _adjust(product, 'OUT')
                    : null,
                icon: const Icon(Icons.swap_horiz, size: 15),
                label: const Text('Move / Adjust'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _adjust(Product product, String direction) async {
    final quantity = await showDialog<int>(
      context: context,
      builder: (context) {
        final field = TextEditingController(text: '1');
        return AlertDialog(
          title: Text(
            direction == 'OUT'
                ? 'Adjust ${product.name}'
                : 'Add stock · ${product.name}',
          ),
          content: TextField(
            controller: field,
            autofocus: true,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(labelText: 'Quantity'),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () =>
                  Navigator.of(context).pop(int.tryParse(field.text.trim())),
              child: const Text('Confirm'),
            ),
          ],
        );
      },
    );
    if (quantity == null || quantity < 1 || !mounted) return;
    final c = AppScope.of(context);
    final error = await c.run(
      () => c.repo.adjustStock(product.id, quantity, direction),
    );
    if (!mounted) return;
    showAppToast(
      context,
      error ??
          '${direction == 'OUT' ? 'Updated' : 'Added'} $quantity units of ${product.name}.',
    );
  }
}
