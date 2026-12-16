import 'package:flutter/material.dart';

import '../../core/theme.dart';
import '../../core/utils.dart';
import '../../data/repository.dart';
import '../../models/models.dart';
import '../../state/app_scope.dart';
import '../../widgets/common.dart';

/// Accounts section of the control panel — `accountsView` in
/// `admin-panel.html` + `renderAccounts()` in `app.js`.
class AccountsPanel extends StatefulWidget {
  const AccountsPanel({super.key});

  @override
  State<AccountsPanel> createState() => _AccountsScreenState();
}

class _AccountsScreenState extends State<AccountsPanel> {
  final _searchController = TextEditingController();
  String _query = '';

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _createAccount() async {
    final created = await showDialog<bool>(
      context: context,
      builder: (context) => const AccountDialog(),
    );
    if (created != true || !mounted) return;
    showAppToast(context, 'Staff account created.');
  }

  Future<void> _toggle(User account) async {
    final wasInactive = account.active == false;
    final controller = AppScope.of(context);
    final error = await controller.run(
      () => controller.repo.setAccountActive(account.id, wasInactive),
    );
    if (!mounted) return;
    showAppToast(
      context,
      error ?? (wasInactive ? 'Account enabled.' : 'Account disabled.'),
    );
  }

  Future<void> _resetPassword(User account) async {
    final next = await showDialog<String>(
      context: context,
      builder: (context) => ResetPasswordDialog(account: account),
    );
    if (next == null || !mounted) return;
    final controller = AppScope.of(context);
    final error = await controller.run(
      () => controller.repo.resetStaffPassword(account.id, next),
    );
    if (!mounted) return;
    showAppToast(context, error ?? 'Password reset.');
  }

  @override
  Widget build(BuildContext context) {
    final accounts = AppScope.of(context).repo.accounts();
    final query = _query.trim().toLowerCase();
    final visible = accounts.where((account) {
      final haystack =
          '${account.name} ${account.email} ${account.username} ${account.role}'
              .toLowerCase();
      return query.isEmpty || haystack.contains(query);
    }).toList(growable: false);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _heading(),
        const SizedBox(height: 16),
        _search(),
        const SizedBox(height: 18),
        if (accounts.isEmpty)
          _empty(
            icon: '♙',
            title: 'No staff accounts yet',
            message: 'Create an account to add a staff member to the panel.',
            actionLabel: 'Create first account',
          )
        else if (visible.isEmpty)
          _empty(
            icon: '♙',
            title: 'No matching accounts',
            message: 'Try a different name or email.',
          )
        else
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final account in visible) ...[
                _row(account),
                const SizedBox(height: 11),
              ],
            ],
          ),
      ],
    );
  }

  // -------------------------------------------------------------- heading

  Widget _heading() {
    return LayoutBuilder(
      builder: (context, constraints) {
        final title = Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: const [
            Text(
              'Admin Panel',
              style: TextStyle(
                fontSize: 29,
                fontWeight: FontWeight.w500,
                letterSpacing: -0.6,
                color: Color(0xFF625e5a),
              ),
            ),
            SizedBox(height: 4),
            Text(
              'Accounts',
              style: TextStyle(fontSize: 13, color: Color(0xFF746c65)),
            ),
          ],
        );
        final button = AppButton(
          label: '＋ Create account',
          variant: AppButtonVariant.primary,
          height: 36,
          fontSize: 11,
          onPressed: _createAccount,
        );
        if (constraints.maxWidth < 520) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [title, const SizedBox(height: 14), button],
          );
        }
        return Row(
          children: [
            Expanded(child: title),
            const SizedBox(width: 15),
            button,
          ],
        );
      },
    );
  }

  // ---------------------------------------------------------------- search

  Widget _search() {
    return Container(
      width: 390,
      height: 34,
      padding: const EdgeInsets.symmetric(horizontal: 11),
      decoration: BoxDecoration(
        color: const Color(0xFFaaa9a8),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        children: [
          const Text(
            '⌕',
            style: TextStyle(fontSize: 13, color: Color(0xFF666666)),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: TextField(
              controller: _searchController,
              onChanged: (value) => setState(() => _query = value),
              style: const TextStyle(fontSize: 11, color: Color(0xFF3c3835)),
              decoration: const InputDecoration(
                isDense: true,
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
                hintText: 'Search accounts',
                hintStyle: TextStyle(fontSize: 11, color: Color(0xFF6f6b68)),
                contentPadding: EdgeInsets.zero,
              ),
            ),
          ),
        ],
      ),
    );
  }

  // ------------------------------------------------------------------ row

  Widget _row(User account) {
    final inactive = account.active == false;
    return Container(
      constraints: const BoxConstraints(minHeight: 63),
      padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 9),
      decoration: BoxDecoration(
        color: AppColors.accountRow,
        borderRadius: BorderRadius.circular(10),
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final identity = Row(
            children: [
              Container(
                width: 39,
                height: 39,
                alignment: Alignment.center,
                decoration: const BoxDecoration(
                  color: Color(0xFFe9e8e4),
                  shape: BoxShape.circle,
                ),
                child: Text(
                  initials(account.name),
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF6e7568),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      account.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      account.email,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 9,
                        color: Color(0xFFffe3c5),
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      '@${account.username}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 9,
                        color: Color(0xFFffe3c5),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          );

          final controls = Wrap(
            spacing: 8,
            runSpacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 11,
                  vertical: 6,
                ),
                decoration: BoxDecoration(
                  color: const Color(0x24ffffff),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Text(
                  account.role,
                  style: const TextStyle(fontSize: 11, color: Colors.white),
                ),
              ),
              AppButton(
                label: inactive ? 'Enable' : 'Disable',
                height: 34,
                fontSize: 10,
                onPressed: () => _toggle(account),
              ),
              AppButton(
                label: 'Reset password',
                height: 34,
                fontSize: 10,
                onPressed: () => _resetPassword(account),
              ),
            ],
          );

          if (constraints.maxWidth < 560) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [identity, const SizedBox(height: 10), controls],
            );
          }
          return Row(
            children: [
              Expanded(child: identity),
              const SizedBox(width: 12),
              controls,
            ],
          );
        },
      ),
    );
  }

  // ---------------------------------------------------------------- empty

  Widget _empty({
    required String icon,
    required String title,
    required String message,
    String? actionLabel,
  }) {
    return Container(
      constraints: const BoxConstraints(minHeight: 210),
      padding: const EdgeInsets.symmetric(vertical: 30, horizontal: 15),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Container(
            width: 44,
            height: 44,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: const Color(0xFFece3d8),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Text(
              icon,
              style: const TextStyle(fontSize: 22, color: Color(0xFFb86d37)),
            ),
          ),
          const SizedBox(height: 13),
          Text(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w600,
              color: Color(0xFF4b443e),
            ),
          ),
          const SizedBox(height: 5),
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 360),
            child: Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 11,
                height: 1.5,
                color: Color(0xFF746c65),
              ),
            ),
          ),
          if (actionLabel != null) ...[
            const SizedBox(height: 14),
            AppButton(
              label: actionLabel,
              height: 34,
              fontSize: 10,
              onPressed: _createAccount,
            ),
          ],
        ],
      ),
    );
  }
}

// ------------------------------------------------------------- create form

class AccountDialog extends StatefulWidget {
  const AccountDialog({super.key});

  @override
  State<AccountDialog> createState() => _AccountDialogState();
}

class _AccountDialogState extends State<AccountDialog> {
  late final TextEditingController _name;
  late final TextEditingController _username;
  late final TextEditingController _email;
  late final TextEditingController _password;
  late final TextEditingController _confirm;

  String _role = 'Staff';
  bool _showPassword = false;
  final Set<String> _businessIds = <String>{};
  bool _seededBusinesses = false;
  String? _message;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _name = TextEditingController();
    _username = TextEditingController();
    _email = TextEditingController();
    _password = TextEditingController();
    _confirm = TextEditingController();
  }

  @override
  void dispose() {
    _name.dispose();
    _username.dispose();
    _email.dispose();
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  String? _validate(List<User> accounts) {
    final username = _username.text.trim();
    final email = _email.text.trim();
    final password = _password.text;
    if (!RegExp(r'^[^\s]{3,20}$').hasMatch(username)) {
      return 'Username must be 3 to 20 characters with no spaces.';
    }
    final usernameTaken = accounts.any(
          (account) => account.username.toLowerCase() == username.toLowerCase(),
        ) ||
        username.toLowerCase() == 'admintm';
    if (usernameTaken) return 'That username is already in use.';
    if (!RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(email)) {
      return 'Enter a valid email address.';
    }
    final emailTaken = accounts.any(
      (account) => account.email.toLowerCase() == email.toLowerCase(),
    );
    if (emailTaken) return 'That email address is already in use.';
    if (password.length < 8) return 'Password must be at least 8 characters.';
    if (password != _confirm.text) return 'Passwords do not match.';
    if (_businessIds.isEmpty) {
      return 'Assign this staff account to at least one business.';
    }
    if (_name.text.trim().isEmpty) return "Enter the staff member's name.";
    return null;
  }

  Future<void> _submit() async {
    if (_saving) return;
    final controller = AppScope.of(context);
    final error = _validate(controller.repo.accounts());
    if (error != null) {
      setState(() => _message = error);
      return;
    }
    setState(() => _saving = true);
    final result = await controller.run(
      () => controller.repo.createStaffAccount(
        AccountInput(
          name: _name.text.trim(),
          username: _username.text.trim(),
          email: _email.text.trim(),
          password: _password.text,
          role: _role,
          businessIds: _businessIds.toList(growable: false),
        ),
      ),
    );
    if (!mounted) return;
    if (result != null) {
      setState(() {
        _saving = false;
        _message = result;
      });
      return;
    }
    Navigator.of(context).pop(true);
  }

  void _generatePassword() {
    final value = 'Staff-${makeId().substring(0, 6)}!';
    setState(() {
      _password.text = value;
      _confirm.text = value;
      _message = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final controller = AppScope.of(context);
    if (!_seededBusinesses) {
      _seededBusinesses = true;
      _businessIds.add(controller.activeBusinessId);
    }
    final businesses = controller.visibleBusinesses;

    return Dialog(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 520),
        child: Padding(
          padding: const EdgeInsets.all(22),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    const Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Eyebrow('Team access'),
                          SizedBox(height: 4),
                          Text(
                            'Create staff account',
                            style: TextStyle(
                              fontSize: 19,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.of(context).pop(),
                      icon: const Text(
                        '×',
                        style: TextStyle(
                          fontSize: 22,
                          color: AppColors.muted,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                _label('Full name'),
                TextField(
                  controller: _name,
                  maxLength: 60,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(counterText: ''),
                ),
                const SizedBox(height: 12),
                _label('Username'),
                TextField(
                  controller: _username,
                  maxLength: 20,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(counterText: ''),
                ),
                const SizedBox(height: 12),
                _label('Email address'),
                TextField(
                  controller: _email,
                  maxLength: 120,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(counterText: ''),
                ),
                const SizedBox(height: 12),
                _label('Role'),
                PillSelect<String>(
                  value: _role,
                  height: 40,
                  items: const [
                    DropdownMenuItem(value: 'Staff', child: Text('Staff')),
                    DropdownMenuItem(value: 'Manager', child: Text('Manager')),
                  ],
                  onChanged: (value) =>
                      setState(() => _role = value ?? 'Staff'),
                ),
                const SizedBox(height: 12),
                _label('Temporary password'),
                TextField(
                  controller: _password,
                  obscureText: !_showPassword,
                  textInputAction: TextInputAction.next,
                ),
                const SizedBox(height: 12),
                _label('Confirm password'),
                TextField(
                  controller: _confirm,
                  obscureText: !_showPassword,
                  onSubmitted: (_) => _submit(),
                ),
                const SizedBox(height: 10),
                AppCheckbox(
                  value: _showPassword,
                  label: 'Show password',
                  onChanged: (value) =>
                      setState(() => _showPassword = value ?? false),
                ),
                const SizedBox(height: 10),
                Align(
                  alignment: Alignment.centerLeft,
                  child: AppButton(
                    label: 'Generate password',
                    onPressed: _generatePassword,
                  ),
                ),
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    border: Border.all(color: AppColors.line),
                    borderRadius: BorderRadius.circular(9),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Padding(
                        padding: EdgeInsets.only(bottom: 8),
                        child: Text(
                          'Assign to businesses',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF71695f),
                          ),
                        ),
                      ),
                      Wrap(
                        spacing: 14,
                        runSpacing: 8,
                        children: [
                          for (final business in businesses)
                            AppCheckbox(
                              value: _businessIds.contains(business.id),
                              label: business.name,
                              onChanged: (checked) => setState(() {
                                if (checked == true) {
                                  _businessIds.add(business.id);
                                } else {
                                  _businessIds.remove(business.id);
                                }
                              }),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
                if (_message != null) ...[
                  const SizedBox(height: 10),
                  Text(
                    _message!,
                    style: const TextStyle(
                      fontSize: 11,
                      color: Color(0xFFb52d28),
                    ),
                  ),
                ],
                const SizedBox(height: 20),
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    AppButton(
                      label: 'Cancel',
                      height: 38,
                      fontSize: 11,
                      padding: const EdgeInsets.symmetric(horizontal: 18),
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 12),
                    AppButton(
                      label: _saving ? 'Creating…' : 'Create account',
                      variant: AppButtonVariant.primary,
                      height: 38,
                      fontSize: 11,
                      padding: const EdgeInsets.symmetric(horizontal: 18),
                      onPressed: _saving ? null : _submit,
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _label(String text) => Padding(
        padding: const EdgeInsets.only(bottom: 6),
        child: Text(
          text,
          style: const TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w600,
            color: Color(0xFF43382f),
          ),
        ),
      );
}

// -------------------------------------------------------- reset password

class ResetPasswordDialog extends StatefulWidget {
  const ResetPasswordDialog({super.key, required this.account});

  final User account;

  @override
  State<ResetPasswordDialog> createState() => _ResetPasswordDialogState();
}

class _ResetPasswordDialogState extends State<ResetPasswordDialog> {
  final _controller = TextEditingController();
  String? _message;
  bool _saving = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_saving) return;
    final value = _controller.text;
    if (value.length < 8) {
      setState(() => _message = 'Password must be at least 8 characters.');
      return;
    }
    setState(() => _saving = true);
    final controller = AppScope.of(context);
    final error = await controller.run(
      () => controller.repo.resetStaffPassword(widget.account.id, value),
    );
    if (!mounted) return;
    if (error != null) {
      setState(() {
        _saving = false;
        _message = error;
      });
      return;
    }
    Navigator.of(context).pop(value);
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
        child: Padding(
          padding: const EdgeInsets.all(22),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Reset password',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 8),
              Text(
                'Enter a new password (at least 8 characters):',
                style: const TextStyle(
                  fontSize: 11,
                  color: AppColors.muted,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                '@${widget.account.username}',
                style: const TextStyle(fontSize: 11, color: AppColors.muted),
              ),
              const SizedBox(height: 14),
              TextField(
                controller: _controller,
                obscureText: true,
                autofocus: true,
                onSubmitted: (_) => _submit(),
              ),
              if (_message != null) ...[
                const SizedBox(height: 10),
                Text(
                  _message!,
                  style: const TextStyle(
                    fontSize: 11,
                    color: Color(0xFFb52d28),
                  ),
                ),
              ],
              const SizedBox(height: 18),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  AppButton(
                    label: 'Cancel',
                    height: 38,
                    fontSize: 11,
                    padding: const EdgeInsets.symmetric(horizontal: 18),
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                  const SizedBox(width: 12),
                  AppButton(
                    label: _saving ? 'Saving…' : 'Reset password',
                    variant: AppButtonVariant.primary,
                    height: 38,
                    fontSize: 11,
                    padding: const EdgeInsets.symmetric(horizontal: 18),
                    onPressed: _saving ? null : _submit,
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
