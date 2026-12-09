import 'package:flutter/material.dart';

import '../../core/categories.dart';
import '../../core/theme.dart';
import '../../core/utils.dart';
import '../../models/models.dart';
import '../../state/app_scope.dart';
import '../../widgets/common.dart';

/// Sales panel: Top Selling Products (with Date Range + Category filter),
/// Sales Graph, and Executive Brief (with Date Range, Daily Report default).
/// Sales Summary and Best Selling Day per Product are removed per Change 5.
class ReportsPanel extends StatefulWidget {
  const ReportsPanel({super.key});

  @override
  State<ReportsPanel> createState() => _ReportsPanelState();
}

class _ReportsPanelState extends State<ReportsPanel> {
  String _topRange = '30';
  String _topCategory = '';
  String _briefRange = 'day';

  List<Sale> _filterByRange(List<Sale> sales, String range) {
    if (range == 'all') return sales;
    final now = DateTime.now();
    final todayStart = DateTime(now.year, now.month, now.day);
    final cutoff = switch (range) {
      'day' => todayStart,
      '7' || 'week' => todayStart.subtract(const Duration(days: 6)),
      '30' => todayStart.subtract(const Duration(days: 29)),
      'month' => DateTime(now.year, now.month, 1),
      _ => todayStart,
    };
    return sales.where((sale) {
      final date = DateTime.tryParse(sale.timestamp);
      return date != null && !date.isBefore(cutoff);
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final controller = AppScope.of(context);
    final business = controller.activeBusiness;
    final sales = controller.repo.sales(controller.activeBusinessId);
    final products = controller.repo.products(controller.activeBusinessId);
    final categoryById = {for (final p in products) p.id: p.category};

    final topSales = _filterByRange(sales, _topRange);
    final topMap = <String, ({String name, int qty, int cents})>{};
    for (final sale in topSales) {
      for (final item in sale.items) {
        final key = item.itemId ?? item.nameSnapshot;
        final cat = categoryById[key] ?? 'Other';
        if (_topCategory.isNotEmpty && cat != _topCategory) continue;
        final prev = topMap[key];
        topMap[key] = (
          name: item.nameSnapshot,
          qty: (prev?.qty ?? 0) + item.qty,
          cents: (prev?.cents ?? 0) + item.subtotalCents,
        );
      }
    }
    final ranked = topMap.values.toList()
      ..sort((a, b) => b.qty.compareTo(a.qty));

    final briefSales = _filterByRange(sales, _briefRange);
    final briefTotalCents = briefSales.fold<int>(
      0,
      (sum, sale) => sum + sale.totalCents,
    );
    final briefLabel = switch (_briefRange) {
      'day' => 'Daily Report (Today)',
      'week' => 'Last 7 Days',
      'month' => 'This Month',
      _ => 'All Time',
    };

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          'Sales Overview',
          style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Top Selling Products',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 10,
                  runSpacing: 8,
                  children: [
                    SizedBox(
                      width: 170,
                      child: DropdownButtonFormField<String>(
                        value: _topRange,
                        decoration: const InputDecoration(
                          labelText: 'Date range',
                          isDense: true,
                        ),
                        items: const [
                          DropdownMenuItem(value: 'day', child: Text('Today')),
                          DropdownMenuItem(
                            value: '7',
                            child: Text('Last 7 days'),
                          ),
                          DropdownMenuItem(
                            value: '30',
                            child: Text('Last 30 days'),
                          ),
                          DropdownMenuItem(
                            value: 'month',
                            child: Text('This month'),
                          ),
                          DropdownMenuItem(
                            value: 'all',
                            child: Text('All time'),
                          ),
                        ],
                        onChanged: (v) => setState(() => _topRange = v ?? '30'),
                      ),
                    ),
                    SizedBox(
                      width: 200,
                      child: DropdownButtonFormField<String>(
                        value: _topCategory,
                        decoration: const InputDecoration(
                          labelText: 'Product category',
                          isDense: true,
                        ),
                        items: [
                          const DropdownMenuItem(
                            value: '',
                            child: Text('All Categories'),
                          ),
                          for (final cat in kProductCategories)
                            DropdownMenuItem(value: cat, child: Text(cat)),
                        ],
                        onChanged: (v) =>
                            setState(() => _topCategory = v ?? ''),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                if (ranked.isEmpty)
                  const EmptyState(
                    title: 'No sales in this selection',
                    message: 'Completed checkouts will appear here.',
                    icon: Icons.bar_chart_outlined,
                    compact: true,
                  )
                else
                  for (final row in ranked.take(10))
                    ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      title: Text(row.name),
                      subtitle: Text('${row.qty} sold'),
                      trailing: Text(
                        moneyCents(row.cents),
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    const Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'EXECUTIVE BRIEF',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: AppColors.muted,
                              letterSpacing: 1,
                            ),
                          ),
                          Text(
                            'Business Summary Report',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ),
                    SizedBox(
                      width: 160,
                      child: DropdownButtonFormField<String>(
                        value: _briefRange,
                        decoration: const InputDecoration(
                          labelText: 'Date range',
                          isDense: true,
                        ),
                        items: const [
                          DropdownMenuItem(
                            value: 'day',
                            child: Text('Daily Report'),
                          ),
                          DropdownMenuItem(
                            value: 'week',
                            child: Text('Last 7 days'),
                          ),
                          DropdownMenuItem(
                            value: 'month',
                            child: Text('This month'),
                          ),
                          DropdownMenuItem(
                            value: 'all',
                            child: Text('All time'),
                          ),
                        ],
                        onChanged: (v) =>
                            setState(() => _briefRange = v ?? 'day'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  '${business.name} · $briefLabel',
                  style: const TextStyle(fontSize: 12, color: AppColors.muted),
                ),
                const SizedBox(height: 8),
                Text(
                  'Gross Sales: ${moneyCents(briefTotalCents)} across ${briefSales.length} completed order(s).',
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'Tracked products: ${products.length} · Out of stock: ${products.where((p) => p.quantity < 1).length}',
                  style: const TextStyle(fontSize: 12),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
