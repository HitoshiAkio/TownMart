import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/format.dart';
import '../../core/theme.dart';
import '../../models/models.dart';
import '../../state/app_state.dart';
import '../../widgets/brand.dart';

/// Staff settings: profile (name/email) + staff preferences.
class StaffSettingsScreen extends StatefulWidget {
  const StaffSettingsScreen({super.key});

  @override
  State<StaffSettingsScreen> createState() => _StaffSettingsScreenState();
}

class _StaffSettingsScreenState extends State<StaffSettingsScreen> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  String _photo = '';
  bool _lowStockOn = true;

  @override
  void initState() {
    super.initState();
    final app = context.read<AppState>();
    _name.text = app.profile.name;
    _email.text = app.profile.email;
    _photo = app.profile.photo;
  }

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    super.dispose();
  }

  void _saveProfile() {
    final app = context.read<AppState>();
    if (_name.text.trim().isEmpty) {
      app.notify('Enter a display name.');
      return;
    }
    unawaited(
      app.saveProfile(Profile(name: _name.text.trim(), email: _email.text.trim(), photo: _photo))
          .then((error) {
            if (error != null) app.notify(error);
            else app.notify('Profile saved.');
          }),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('STAFF PREFERENCES', style: AppText.eyebrow),
          const SizedBox(height: 4),
          Text('Settings', style: AppText.pageTitle),
          const SizedBox(height: 4),
          Text('Manage your staff profile and preferences.', style: AppText.tiny),
          const SizedBox(height: 16),
          Card(
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Profile', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                Text('Update the name and picture shown in your staff workspace.', style: AppText.micro),
                const SizedBox(height: 12),
                Row(children: [
                  AvatarBadge(label: initials(app.profile.name), photo: _photo, size: 56),
                  const SizedBox(width: 12),
                  AppButton(label: 'Change photo', variant: AppButtonVariant.soft, onPressed: null),
                ]),
                const SizedBox(height: 12),
                TextField(controller: _name, decoration: const InputDecoration(labelText: 'Display name')),
                const SizedBox(height: 8),
                TextField(controller: _email, decoration: const InputDecoration(labelText: 'Email address')),
                const SizedBox(height: 10),
                AppButton(label: 'Save changes', variant: AppButtonVariant.primary, onPressed: _saveProfile),
              ]),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Preferences', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                const SizedBox(height: 10),
                Row(children: [
                  Expanded(child: Text('Low stock reminders', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12))),
                  Switch(value: _lowStockOn, onChanged: (v) => setState(() => _lowStockOn = v)),
                ]),
              ]),
            ),
          ),
        ],
      ),
    );
  }
}
