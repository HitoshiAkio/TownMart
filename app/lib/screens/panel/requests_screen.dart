import 'package:flutter/material.dart';

import '../../core/theme.dart';
import '../../models/models.dart';
import '../../state/app_scope.dart';
import '../../widgets/common.dart';

/// Requests section of Owner Panel: list preview only; tap to open details + Approve/Deny,
/// plus a Request History toggle button.
class RequestsPanel extends StatefulWidget {
  const RequestsPanel({super.key});

  @override
  State<RequestsPanel> createState() => _RequestsScreenState();
}

class _RequestsScreenState extends State<RequestsPanel> {
  final _searchController = TextEditingController();
  String _query = '';
  bool _showHistory = false;

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _resolve(StockRequest request, String status) async {
    final controller = AppScope.of(context);
    final error = await controller.run(
      () => controller.repo.resolveRequest(request.id, status),
    );
    if (!mounted) return;
    showAppToast(
      context,
      error ??
          (status == 'approved' ? 'Request approved.' : 'Request denied.'),
    );
  }

  Future<void> _openRequestDetail(StockRequest request) async {
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('${request.type} request'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'From ${request.name} · ${request.status.toUpperCase()}',
              style: const TextStyle(fontSize: 12, color: AppColors.muted),
            ),
            const SizedBox(height: 10),
            Text(request.product, style: const TextStyle(fontSize: 14)),
          ],
        ),
        actions: [
          if (request.status == 'pending') ...[
            TextButton(
              onPressed: () async {
                Navigator.of(ctx).pop();
                await _resolve(request, 'denied');
              },
              style: TextButton.styleFrom(
                foregroundColor: const Color(0xFFdc2626),
              ),
              child: const Text('Deny'),
            ),
            FilledButton(
              onPressed: () async {
                Navigator.of(ctx).pop();
                await _resolve(request, 'approved');
              },
              child: const Text('Approve'),
            ),
          ],
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final controller = AppScope.of(context);
    final requests = controller.repo.requests(controller.activeBusinessId);
    final query = _query.trim().toLowerCase();
    final visible = requests.where((request) {
      final isPending = request.status == 'pending';
      if (_showHistory ? isPending : !isPending) return false;
      final haystack =
          '${request.name} ${request.type} ${request.product} ${request.status}'
              .toLowerCase();
      return query.isEmpty || haystack.contains(query);
    }).toList(growable: false);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Owner Panel',
                    style: TextStyle(
                      fontSize: 26,
                      fontWeight: FontWeight.w500,
                      color: Color(0xFF625e5a),
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    _showHistory
                        ? 'Request History (Approved & Denied)'
                        : 'Pending Requests — tap any item to review',
                    style: const TextStyle(fontSize: 12, color: AppColors.muted),
                  ),
                ],
              ),
            ),
            AppButton(
              label: _showHistory ? 'Pending Requests' : 'Request History',
              onPressed: () => setState(() => _showHistory = !_showHistory),
            ),
          ],
        ),
        const SizedBox(height: 14),
        TextField(
          controller: _searchController,
          onChanged: (value) => setState(() => _query = value),
          decoration: const InputDecoration(
            prefixIcon: Icon(Icons.search, size: 18),
            hintText: 'Search requests',
            isDense: true,
          ),
        ),
        const SizedBox(height: 14),
        if (visible.isEmpty)
          EmptyState(
            title: _showHistory
                ? 'No request history yet'
                : 'No pending requests',
            message: _showHistory
                ? 'Approved and denied staff requests will appear here.'
                : 'Staff stock requests will appear here.',
            icon: Icons.inbox_outlined,
            compact: true,
          )
        else
          for (final request in visible)
            Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                onTap: () => _openRequestDetail(request),
                title: Text(
                  '${request.name} · ${request.type}',
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                subtitle: Text(
                  request.product,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 12),
                ),
                trailing: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: request.status == 'approved'
                        ? const Color(0xFFdcfce7)
                        : request.status == 'denied'
                            ? const Color(0xFFfee2e2)
                            : const Color(0xFFfef3c7),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    request.status == 'pending'
                        ? 'Pending'
                        : request.status[0].toUpperCase() +
                            request.status.substring(1),
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: request.status == 'approved'
                          ? const Color(0xFF166534)
                          : request.status == 'denied'
                              ? const Color(0xFFb91c1c)
                              : const Color(0xFF92400e),
                    ),
                  ),
                ),
              ),
            ),
      ],
    );
  }
}
