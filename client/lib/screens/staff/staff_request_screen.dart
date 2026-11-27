import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme.dart';
import '../../state/app_state.dart';

/// Staff request form.
class StaffRequestScreen extends StatefulWidget {
  const StaffRequestScreen({super.key});

  @override
  State<StaffRequestScreen> createState() => _StaffRequestScreenState();
}

class _StaffRequestScreenState extends State<StaffRequestScreen> {
  final _type = TextEditingController();
  final _details = TextEditingController();

  static const _types = ['Restock product', 'Add a new product', 'Other'];

  @override
  void dispose() {
    _type.dispose();
    _details.dispose();
    super.dispose();
  }

  bool _canCreate(AppState app) {
    final role = app.user?.role ?? '';
    return role == 'Admin' || role == 'Staff' || role == 'Manager';
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('STAFF STOCK REQUEST', style: AppText.eyebrow),
          const SizedBox(height: 4),
          Text('Request stock', style: AppText.pageTitle),
          const SizedBox(height: 4),
          Text('Send an item request to the store admin.', style: AppText.tiny),
          const SizedBox(height: 18),
          SizedBox(width: double.infinity, child: DropdownButtonFormField<String>(
              value: _type.text,
              items: [
                const DropdownMenuItem<String>(value: null, child: Text('Choose request type', style: AppText.tiny)),
                for (final t in _types) DropdownMenuItem<String>(value: t, child: Text(t, style: AppText.small)),
              ],
              onChanged: (v) => _type.text = v ?? '',
              style: AppText.small,
              decoration: const InputDecoration(labelText: 'Request type'))),
          const SizedBox(height: 8),
          TextField(controller: _details, maxLines: 4,
              decoration: const InputDecoration(labelText: 'Request', hintText: 'Describe the item and quantity you need')),
          const SizedBox(height: 10),
          Row(children: [
            AppButton(label: 'Reset', variant: AppButtonVariant.soft, onPressed: () {
              _type.clear();
              _details.clear();
            }),
            const SizedBox(width: 8),
            AppButton(label: 'Cancel', variant: AppButtonVariant.cancel),
            const SizedBox(width: 8),
            AppButton(label: 'Confirm', variant: AppButtonVariant.primary, onPressed: () => _submit(app)),
          ]),
        ],
      ),
    );
  }

  void _submit(AppState app) {
    if (!_canCreate(app)) {
      app.notify("You don't have access to create requests.");
      return;
    }
    final type = _type.text.trim();
    final details = _details.text.trim();
    if (type.isEmpty || details.isEmpty) {
      app.notify('Choose a request type and enter details.');
      return;
    }
    unawaited(
      app.submitRequest(type: type, details: details).then((error) {
        if (error != null) {
          app.notify(error);
          return;
        }
        _type.clear();
        _details.clear();
        app.notify('Request sent to the admin.');
      }),
    );
  }
}
