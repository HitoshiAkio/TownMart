import 'package:flutter/material.dart';

import '../../core/theme.dart';
import '../../data/repository.dart';
import '../../state/app_scope.dart';
import '../../widgets/common.dart';
import '../shell/staff_shell.dart';

class StaffRequestScreen extends StatefulWidget {
  const StaffRequestScreen({super.key, required this.onNavigate});
  final void Function(StaffPage) onNavigate;
  @override
  State<StaffRequestScreen> createState() => _StaffRequestScreenState();
}

class _StaffRequestScreenState extends State<StaffRequestScreen> {
  final _details = TextEditingController();
  String _type = 'Restock product';
  bool _saving = false;
  @override
  void dispose() {
    _details.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = AppScope.of(context);
    final user = c.currentUser;
    final allRequests = c.repo.requests(c.activeBusinessId);
    final myRequests = allRequests.where((req) {
      if (user == null) return false;
      final uname = (user.name.isNotEmpty ? user.name : user.username)
          .toLowerCase();
      return req.name.toLowerCase() == uname;
    }).toList();
    final recentResolved = myRequests
        .where((r) => r.status == 'approved' || r.status == 'denied')
        .toList();

    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 560),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (recentResolved.isNotEmpty) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: recentResolved.first.status == 'approved'
                        ? const Color(0xFFdcfce7)
                        : const Color(0xFFfee2e2),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    'Latest update: Your request "${recentResolved.first.product}" was ${recentResolved.first.status.toUpperCase()}.',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: recentResolved.first.status == 'approved'
                          ? const Color(0xFF166534)
                          : const Color(0xFF991b1b),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
              ],
              const Text(
                'Staff request',
                style: TextStyle(fontSize: 25, fontWeight: FontWeight.w600),
              ),
              const Text(
                'Send a request to your store owner.',
                style: TextStyle(color: AppColors.muted),
              ),
              const SizedBox(height: 18),
              DropdownButtonFormField<String>(
                value: _type,
                decoration: const InputDecoration(labelText: 'Request type'),
                items: const [
                  DropdownMenuItem(
                    value: 'Restock product',
                    child: Text('Restock product'),
                  ),
                  DropdownMenuItem(
                    value: 'Add a new product',
                    child: Text('Add a new product'),
                  ),
                  DropdownMenuItem(value: 'Other', child: Text('Other')),
                ],
                onChanged: (v) => setState(() => _type = v ?? 'Restock product'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _details,
                minLines: 4,
                maxLines: 7,
                decoration: const InputDecoration(
                  labelText: 'Request details',
                  alignLabelWithHint: true,
                ),
              ),
              const SizedBox(height: 14),
              AppButton(
                label: _saving ? 'Sending…' : 'Submit request',
                variant: AppButtonVariant.primary,
                onPressed: _saving ? null : _submit,
              ),
              const SizedBox(height: 24),
              const Text(
                'Your Request Updates',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 8),
              if (myRequests.isEmpty)
                const Text(
                  'No requests submitted yet.',
                  style: TextStyle(fontSize: 12, color: AppColors.muted),
                )
              else
                for (final req in myRequests.take(15))
                  Card(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: ListTile(
                      dense: true,
                      title: Text(
                        req.product,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                      subtitle: Text(
                        req.type,
                        style: const TextStyle(fontSize: 11),
                      ),
                      trailing: _statusChip(req.status),
                    ),
                  ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _statusChip(String status) {
    final s = status.toLowerCase();
    final bg = s == 'approved'
        ? const Color(0xFFdcfce7)
        : s == 'denied'
            ? const Color(0xFFfee2e2)
            : const Color(0xFFfef3c7);
    final fg = s == 'approved'
        ? const Color(0xFF166534)
        : s == 'denied'
            ? const Color(0xFFb91c1c)
            : const Color(0xFF92400e);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        s == 'approved'
            ? 'Approved'
            : s == 'denied'
                ? 'Denied'
                : 'Pending',
        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg),
      ),
    );
  }

  Future<void> _submit() async {
    final text = _details.text.trim();
    if (text.isEmpty) {
      showAppToast(context, 'Enter request details.');
      return;
    }
    setState(() => _saving = true);
    final c = AppScope.of(context);
    final error = await c.run(
      () => c.repo.submitRequest(StockRequestInput(type: _type, details: text)),
    );
    if (!mounted) return;
    setState(() => _saving = false);
    showAppToast(context, error ?? 'Request received.');
    if (error == null) _details.clear();
  }
}
