import 'package:flutter/material.dart';

import '../../core/theme.dart';
import '../../core/utils.dart';
import '../../models/models.dart';
import '../../state/app_scope.dart';
import '../../widgets/common.dart';

/// Audit log — `history.html` + `initHistory()`.
class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key});

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  final _searchController = TextEditingController();

  String _query = '';
  String _action = '';
  String _user = '';
  String _from = '';
  String _to = '';
  int _limit = 25;

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _resetLimit() => _limit = 25;

  @override
  Widget build(BuildContext context) {
    final controller = AppScope.of(context);
    final history = List<HistoryEntry>.of(
      controller.repo.history(controller.activeBusiness.id),
    )
      ..sort((a, b) => (b.timestamp).compareTo(a.timestamp));

    final actions = history.map((e) => e.resolvedAction).toSet().toList()
      ..sort();
    final users = history.map((e) => e.actor).toSet().toList()..sort();

    if (_action.isNotEmpty && !actions.contains(_action)) _action = '';
    if (_user.isNotEmpty && !users.contains(_user)) _user = '';

    final query = _query.trim().toLowerCase();
    final filtered = history.where((entry) {
      final date = dayInManila(entry.timestamp);
      return (_from.isEmpty || date.compareTo(_from) >= 0) &&
          (_to.isEmpty || date.compareTo(_to) <= 0) &&
          (_action.isEmpty || entry.resolvedAction == _action) &&
          (_user.isEmpty || entry.actor == _user) &&
          (query.isEmpty ||
              '${entry.resolvedAction} ${entry.actor} ${entry.resolvedDetails}'
                  .toLowerCase()
                  .contains(query));
    }).toList(growable: false);

    final visible = filtered.take(_limit).toList(growable: false);

    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 875),
        child: Padding(
          padding: const EdgeInsets.only(top: 30),
          child: Container(
            width: double.infinity,
            constraints: const BoxConstraints(minHeight: 450),
            padding: const EdgeInsets.fromLTRB(38, 28, 38, 30),
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(
                top: Radius.circular(13),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _titleRow(actions, users),
                const SizedBox(height: 20),
                if (visible.isEmpty)
                  _empty(filtered.length)
                else ...[
                  for (final entry in visible) ...[
                    _row(entry),
                    const SizedBox(height: 10),
                  ],
                  if (filtered.length > _limit)
                    Center(
                      child: AppButton(
                        label: 'Load more',
                        onPressed: () =>
                            setState(() => _limit += 25),
                      ),
                    ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }

  // ---------------------------------------------------------------- header

  Widget _titleRow(List<String> actions, List<String> users) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final stacked = constraints.maxWidth < 720;
        final filters = Wrap(
          spacing: 9,
          runSpacing: 9,
          children: [
            SizedBox(
              width: 145,
              child: _orangeField(
                child: TextField(
                  controller: _searchController,
                  onChanged: (value) => setState(() {
                    _query = value;
                    _resetLimit();
                  }),
                  style: const TextStyle(fontSize: 10, color: Colors.white),
                  decoration: const InputDecoration(
                    isDense: true,
                    border: InputBorder.none,
                    enabledBorder: InputBorder.none,
                    focusedBorder: InputBorder.none,
                    hintText: 'Search history',
                    hintStyle: TextStyle(fontSize: 10, color: Colors.white70),
                    contentPadding: EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 7,
                    ),
                  ),
                ),
              ),
            ),
            SizedBox(
              width: 115,
              child: PillSelect<String>(
                value: _user.isEmpty ? null : _user,
                width: 115,
                height: 28,
                background: AppColors.accountRow,
                borderColor: Colors.transparent,
                style: const TextStyle(fontSize: 10, color: Colors.white),
                items: [
                  const DropdownMenuItem(
                    value: '',
                    child: Text('All users'),
                  ),
                  for (final user in users)
                    DropdownMenuItem(value: user, child: Text(user)),
                ],
                onChanged: (value) => setState(() {
                  _user = value ?? '';
                  _resetLimit();
                }),
              ),
            ),
            SizedBox(
              width: 130,
              child: PillSelect<String>(
                value: _action.isEmpty ? null : _action,
                width: 130,
                height: 28,
                background: AppColors.accountRow,
                borderColor: Colors.transparent,
                style: const TextStyle(fontSize: 10, color: Colors.white),
                items: [
                  const DropdownMenuItem(
                    value: '',
                    child: Text('All actions'),
                  ),
                  for (final action in actions)
                    DropdownMenuItem(
                      value: action,
                      child: Text(actionLabel(action)),
                    ),
                ],
                onChanged: (value) => setState(() {
                  _action = value ?? '';
                  _resetLimit();
                }),
              ),
            ),
            _dateFilter('From date', _from, (value) => setState(() {
              _from = value;
              _resetLimit();
            })),
            _dateFilter('To date', _to, (value) => setState(() {
              _to = value;
              _resetLimit();
            })),
          ],
        );

        if (stacked) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'HISTORY',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w500,
                  color: Color(0xFFbd6727),
                ),
              ),
              const SizedBox(height: 14),
              filters,
            ],
          );
        }
        return Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Expanded(
              child: Text(
                'HISTORY',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w500,
                  color: Color(0xFFbd6727),
                ),
              ),
            ),
            filters,
          ],
        );
      },
    );
  }

  Widget _orangeField({required Widget child}) {
    return Container(
      height: 28,
      padding: const EdgeInsets.symmetric(horizontal: 4),
      decoration: BoxDecoration(
        color: AppColors.accountRow,
        borderRadius: BorderRadius.circular(15),
      ),
      child: child,
    );
  }

  Widget _dateFilter(
    String label,
    String value,
    ValueChanged<String> onChanged,
  ) {
    return SizedBox(
      width: 145,
      child: InkWell(
        borderRadius: BorderRadius.circular(15),
        onTap: () async {
          final now = DateTime.now();
          final picked = await showDatePicker(
            context: context,
            initialDate: value.isEmpty
                ? now
                : (DateTime.tryParse(value) ?? now),
            firstDate: DateTime(2015),
            lastDate: now.add(const Duration(days: 365)),
          );
          if (picked == null) return;
          onChanged(
            '${picked.year.toString().padLeft(4, '0')}-'
            '${picked.month.toString().padLeft(2, '0')}-'
            '${picked.day.toString().padLeft(2, '0')}',
          );
        },
        child: _orangeField(
          child: Row(
            children: [
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  value.isEmpty ? label : value,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 10, color: Colors.white),
                ),
              ),
              const Icon(Icons.calendar_today, size: 12, color: Colors.white),
              if (value.isNotEmpty)
                InkWell(
                  onTap: () => onChanged(''),
                  child: const Padding(
                    padding: EdgeInsets.all(4),
                    child: Text(
                      '×',
                      style: TextStyle(fontSize: 12, color: Colors.white),
                    ),
                  ),
                )
              else
                const SizedBox(width: 8),
            ],
          ),
        ),
      ),
    );
  }

  // ------------------------------------------------------------------ rows

  Widget _row(HistoryEntry entry) {
    final action = entry.resolvedAction;
    final badge = action == 'CHECKOUT'
        ? r'$'
        : action == 'STOCK_ADDED'
            ? '+'
            : '•';
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFe4dfd6)),
      ),
      child: Wrap(
        spacing: 12,
        runSpacing: 8,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          Container(
            width: 34,
            height: 34,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: action == 'CHECKOUT'
                  ? const Color(0xFFf6f1e8)
                  : const Color(0xFFedf2e6),
              borderRadius: BorderRadius.circular(9),
            ),
            child: Text(
              badge,
              style: TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.w700,
                color: action == 'CHECKOUT'
                    ? const Color(0xFFb28253)
                    : const Color(0xFF65894f),
              ),
            ),
          ),
          SizedBox(
            width: 200,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  actionLabel(action),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  entry.resolvedDetails,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 10,
                    color: Color(0xFF8b8176),
                  ),
                ),
              ],
            ),
          ),
          Text(
            '${entry.actor} · ${entry.role}',
            style: const TextStyle(fontSize: 10, color: Color(0xFF8b8176)),
          ),
          Text(
            formatDateManila(entry.timestamp),
            style: const TextStyle(fontSize: 10, color: Color(0xFFbb6727)),
          ),
        ],
      ),
    );
  }

  // ----------------------------------------------------------------- empty

  Widget _empty(int filteredCount) {
    final matching = filteredCount > 0;
    return Container(
      constraints: const BoxConstraints(minHeight: 245),
      padding: const EdgeInsets.only(top: 30, bottom: 30),
      decoration: const BoxDecoration(
        border: Border(top: BorderSide(color: Color(0xFFf0ede7))),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Container(
            width: 48,
            height: 48,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              color: Color(0xFFf6f1e8),
              shape: BoxShape.circle,
            ),
            child: const Text(
              '◷',
              style: TextStyle(fontSize: 25, color: Color(0xFFb28253)),
            ),
          ),
          const SizedBox(height: 13),
          Text(
            matching ? 'No matching activity' : 'No activity yet',
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 5),
          Text(
            matching
                ? 'Try another date or filter.'
                : 'Actions for this business will appear here.',
            style: const TextStyle(fontSize: 11, color: Color(0xFF777777)),
          ),
        ],
      ),
    );
  }
}
