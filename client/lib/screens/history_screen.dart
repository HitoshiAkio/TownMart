import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/format.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../state/app_state.dart';

/// Store records: activity list with badges and filters + load more.
class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key});

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  final TextEditingController _search = TextEditingController();
  String _user = '';
  String _action = '';
  DateTime? _from;
  DateTime? _to;
  int _limit = 25;

  @override
  void initState() {
    super.initState();
    (_load());
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    context.read<AppState>().loadHistory(
      search: _search.text,
      user: _user,
      action: _action,
      from: _from == null ? '' : isoDateOf(_from!),
      to: _to == null ? '' : isoDateOf(_to!),
      limit: _limit,
    );
  }

  void _reload() {
    setState(() => _limit = 25);
    (_load());
  }

  void _loadMore() {
    setState(() => _limit += 25);
    (_load());
  }

  bool get _hasActiveFilters =>
      _search.text.isNotEmpty ||
      _user.isNotEmpty ||
      _action.isNotEmpty ||
      _from != null ||
      _to != null;

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final entries = app.history;
    final users = ['', ...app.historyFilterUsers.where((u) => u.isNotEmpty)];
    final actions = ['', ...app.historyFilterActions.where((a) => a.isNotEmpty)];

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('STORE RECORDS', style: AppText.eyebrow),
          const SizedBox(height: 4),
          Text('HISTORY', style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w500)),
          const SizedBox(height: 12),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: AppSearchField(controller: _search, hint: 'Search history', onChanged: (_) => _reload())),
              const SizedBox(width: 8),
              SizedBox(width: 150, child: _Dropdown(
                  value: _user, hint: 'All users',
                  items: users.map((u) => u.isEmpty ? 'All users' : u).toList(),
                  values: users,
                  onChanged: (v) => setState(() {
                    _user = v ?? '';
                    _reload();
                  }))),
              const SizedBox(width: 8),
              SizedBox(width: 150, child: _Dropdown(
                  value: _action, hint: 'All actions',
                  items: actions.map((a) => a.isEmpty ? 'All actions' : a.replaceAll('_', ' ')).toList(),
                  values: actions,
                  onChanged: (v) => setState(() {
                    _action = v ?? '';
                    _reload();
                  }))),
              const SizedBox(width: 8),
              SizedBox(width: 110, child: _DateField('From date', _from, (d) => setState(() {
                    _from = d;
                    _reload();
                  }))),
              const SizedBox(width: 8),
              SizedBox(width: 110, child: _DateField('To date', _to, (d) => setState(() {
                    _to = d;
                    _reload();
                  }))),
            ],
          ),
          const SizedBox(height: 12),
          if (entries.isEmpty)
            Column(children: [
              Text(_hasActiveFilters ? 'No matching activity' : 'No activity yet', style: AppText.small),
              Text(_hasActiveFilters ? 'Try another date or filter.' : 'Actions for this business will appear here.', style: AppText.tiny),
            ])
          else
            ...entries.map((e) => _Row(entry: e)),
          const SizedBox(height: 8),
          if (app.historyHasMore)
            AppButton(label: 'Load more', variant: AppButtonVariant.soft, onPressed: _loadMore),
        ],
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({required this.entry});
  final HistoryEntry entry;

  Color _toneColor(String action) {
    switch (actionTone(action)) {
      case 'sale':
        return AppColors.orange;
      case 'good':
        return AppColors.green;
      case 'bad':
        return AppColors.red;
      default:
        return AppColors.muted;
    }
  }

  @override
  Widget build(BuildContext context) {
    final badge = entry.action == 'CHECKOUT' ? '\$' : entry.action == 'STOCK_ADDED' ? '+' : '•';
    final title = (entry.action.isEmpty ? 'Activity' : entry.action).replaceAll('_', ' ');
    final subtitle = entry.details.isEmpty ? 'Inventory updated' : entry.details;
    final actor = '${entry.userName.isEmpty ? 'Admin' : entry.userName} · '
        '${entry.role.isEmpty ? 'Admin' : entry.role}';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            margin: const EdgeInsets.only(top: 2, right: 8),
            width: 26,
            height: 26,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: _toneColor(entry.action).withValues(alpha: .14),
              shape: BoxShape.circle,
            ),
            child: Text(badge,
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: _toneColor(entry.action))),
          ),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
              Text(subtitle, style: AppText.tiny),
              Text(actor, style: AppText.micro),
              Text(formatDate(entry.timestamp), style: AppText.micro),
            ]),
          ),
        ],
      ),
    );
  }
}

/// Date picker field (`.history-date`).
class _DateField extends StatelessWidget {
  const _DateField(this.label, this.value, this.onChanged);
  final String label;
  final DateTime? value;
  final ValueChanged<DateTime?> onChanged;

  @override
  Widget build(BuildContext context) {
    return TextField(
      readOnly: true,
      controller: TextEditingController(
        text: value == null ? '' : isoDateOf(value!),
      ),
      decoration: InputDecoration(
        labelText: label,
        isDense: true,
        filled: true,
        fillColor: AppColors.selectFill,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
      ),
      onTap: () async {
        final picked = await showDatePicker(
          context: context,
          initialDate: value ?? nowManila(),
          firstDate: DateTime(2000),
          lastDate: DateTime(2035),
        );
        if (picked != null) onChanged(picked);
      },
    );
  }
}

class _Dropdown extends StatelessWidget {
  const _Dropdown({
    required this.value,
    required this.hint,
    required this.items,
    required this.values,
    required this.onChanged,
  });

  final String value;
  final String hint;
  final List<String> items;
  final List<String> values;
  final ValueChanged<String?> onChanged;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 150,
      child: DropdownButtonFormField<String>(
        value: value.isEmpty ? null : value,
        items: [
          DropdownMenuItem<String>(value: values.isEmpty ? null : values.first, child: Text(hint, style: AppText.tiny)),
          for (var i = 1; i < items.length; i++)
            DropdownMenuItem<String>(value: values[i], child: Text(items[i], style: AppText.tiny)),
        ],
        onChanged: onChanged,
        isExpanded: true,
        style: AppText.tiny,
        decoration: InputDecoration(
          isDense: true, filled: true, fillColor: AppColors.selectFill,
          contentPadding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
          enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(15), borderSide: const BorderSide(color: AppColors.fieldBorder)),
          focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(15), borderSide: const BorderSide(color: AppColors.orange)),
        ),
      ),
    );
  }
}
