import 'package:flutter/material.dart';

import '../core/theme.dart';
import '../state/app_controller.dart';
import '../widgets/common.dart';

/// Login portal, ported from `index.html` + the `.login-*` styles.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.controller});

  final AppController controller;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _usernameController = TextEditingController();
  final _passwordController = TextEditingController();

  String _selectedWorkspace = ''; // '' = picker, 'townmart' | 'tagpuan'
  bool _showPassword = false;
  bool _submitting = false;
  String? _error;

  bool get _isTagpuan => _selectedWorkspace == 'tagpuan';
  String get _wsTitle => _isTagpuan ? 'Tagpuan' : 'Town Mart';
  String get _wsSub => _isTagpuan
      ? 'Coffee Shop & Cafe Recipe Workspace'
      : 'Retail & Grocery Inventory Workspace';
  String get _wsLogo => _isTagpuan
      ? 'assets/tagpuan-logo.jpg'
      : 'assets/townmart-app-icon-512.png';

  @override
  void dispose() {
    _usernameController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting) return;
    setState(() {
      _submitting = true;
      _error = null;
    });

    final error = await widget.controller.login(
      username: _usernameController.text,
      password: _passwordController.text,
      workspace: _selectedWorkspace,
    );

    if (!mounted) return;
    setState(() {
      _submitting = false;
      if (error != null) {
        _error = error;
        _passwordController.clear();
      }
    });
  }

  void _selectWorkspace(String ws) {
    setState(() {
      _selectedWorkspace = ws;
      _error = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.loginBg,
      resizeToAvoidBottomInset: true,
      body: LayoutBuilder(
        builder: (context, constraints) {
          final wide = constraints.maxWidth >= 820;
          final height = constraints.maxHeight;
          final panelWidth = wide
              ? (constraints.maxWidth * 0.45).clamp(430.0, 520.0)
              : constraints.maxWidth;
          final panelHeight = wide ? height - 48 : (height * 0.62).clamp(360.0, height);

          return Stack(
            fit: StackFit.expand,
            children: [
              // Illustration backdrop.
              ColoredBox(
                color: const Color(0xFFf4ddc5),
                child: Image.asset(
                  'assets/formalpic.jpg',
                  fit: BoxFit.cover,
                  alignment: wide ? const Alignment(0, -0.06) : Alignment.center,
                  errorBuilder: (_, __, ___) => const ColoredBox(
                    color: Color(0xFFf4ddc5),
                  ),
                ),
              ),
              // Orange topline.
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                height: 48,
                child: ColoredBox(color: AppColors.loginTopline),
              ),
              // Curved form panel.
              Positioned(
                left: 0,
                top: 48,
                width: panelWidth,
                height: panelHeight,
                child: _buildPanel(wide),
              ),
              // Dynamic workspace hero branding on right side (wide screens).
              if (wide)
                Positioned(
                  left: panelWidth + 32,
                  right: 32,
                  top: 0,
                  bottom: 0,
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 420),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(18),
                            child: Image.asset(
                              _wsLogo,
                              width: 72,
                              height: 72,
                              fit: BoxFit.cover,
                            ),
                          ),
                          const SizedBox(width: 16),
                          Flexible(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  _isTagpuan ? 'TAGPUAN' : 'TOWN MART',
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: 1.5,
                                    color: _isTagpuan
                                        ? const Color(0xFF8B5228)
                                        : AppColors.orangeDark,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                const Text(
                                  'Inventory Management System',
                                  style: TextStyle(
                                    fontSize: 26,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.ink,
                                    height: 1.12,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  _isTagpuan
                                      ? 'Coffee shop inventory & recipes, all in one place.'
                                      : 'Everything your store needs, all in one place.',
                                  style: const TextStyle(
                                    fontSize: 13,
                                    color: Color(0xFF5A524B),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              // Hand-written caption.
              Positioned(
                right: 22,
                bottom: 17,
                child: Text(
                  'A little shop full of good things.',
                  style: TextStyle(
                    color: const Color(0xFF6f3e2b),
                    fontFamily: 'Georgia',
                    fontSize: wide ? 12 : 10,
                    fontStyle: FontStyle.italic,
                    shadows: const [
                      Shadow(color: Color(0x88ffffff), offset: Offset(0, 1)),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _buildPanel(bool wide) {
    return Container(
      padding: EdgeInsets.only(
        left: panelPadding(wide, 0.08),
        right: panelPadding(wide, 0.11),
        top: 32,
        bottom: 32,
      ),
      decoration: BoxDecoration(
        color: AppColors.loginPanel,
        borderRadius: BorderRadius.only(
          topRight: Radius.elliptical(300, 260),
          bottomRight: Radius.elliptical(300, 260),
        ),
      ),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 360),
          child: ScrollConfiguration(
            behavior: ScrollConfiguration.of(context).copyWith(scrollbars: false),
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Eyebrow('WORKSPACE PORTAL'),
                  const SizedBox(height: 7),
                  Text(
                    _selectedWorkspace.isEmpty
                        ? 'Choose Workspace'
                        : 'Log in to $_wsTitle',
                    style: const TextStyle(
                      fontSize: 23,
                      letterSpacing: 0.2,
                      fontWeight: FontWeight.w700,
                      color: AppColors.ink,
                    ),
                  ),
                  const SizedBox(height: 5),
                  Text(
                    _selectedWorkspace.isEmpty
                        ? 'Select which workspace you want to access.'
                        : 'Enter your account email and password to continue.',
                    style: const TextStyle(fontSize: 12, color: Color(0xFF77716b)),
                  ),
                  const SizedBox(height: 18),
                  if (_selectedWorkspace.isEmpty) ...[
                    Row(
                      children: [
                        Expanded(
                          child: _WorkspaceCardButton(
                            logoAsset: 'assets/townmart-app-icon-512.png',
                            title: 'Town Mart',
                            subtitle: 'Retail & Grocery',
                            accent: AppColors.orange,
                            onTap: () => _selectWorkspace('townmart'),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: _WorkspaceCardButton(
                            logoAsset: 'assets/tagpuan-logo.jpg',
                            title: 'Tagpuan',
                            subtitle: 'Coffee Shop & Recipes',
                            accent: const Color(0xFF8B5228),
                            onTap: () => _selectWorkspace('tagpuan'),
                          ),
                        ),
                      ],
                    ),
                  ] else ...[
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 10,
                      ),
                      decoration: BoxDecoration(
                        color: _isTagpuan
                            ? const Color(0xFFFDF3EA)
                            : const Color(0xFFF3F8F5),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: _isTagpuan
                              ? const Color(0xFFE6C2A3)
                              : const Color(0xFFC5DFCE),
                        ),
                      ),
                      child: Row(
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: Image.asset(
                              _wsLogo,
                              width: 34,
                              height: 34,
                              fit: BoxFit.cover,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '$_wsTitle Workspace',
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.ink,
                                  ),
                                ),
                                Text(
                                  _wsSub,
                                  style: const TextStyle(
                                    fontSize: 10.5,
                                    color: Color(0xFF6B655F),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          TextButton(
                            onPressed: () => _selectWorkspace(''),
                            style: TextButton.styleFrom(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 6,
                              ),
                              backgroundColor: Colors.white,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(999),
                              ),
                            ),
                            child: const Text(
                              '← Switch',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: AppColors.ink,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 22,
                        vertical: 20,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(12),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x0c59371a),
                            blurRadius: 18,
                            offset: Offset(0, 6),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _fieldLabel('Email or username'),
                          _textField(
                            controller: _usernameController,
                            hint: 'Enter your account email or username',
                            autofill: const [AutofillHints.username],
                            onSubmitted: (_) => _submit(),
                          ),
                          const SizedBox(height: 12),
                          _fieldLabel('Password'),
                          _textField(
                            controller: _passwordController,
                            hint: 'Enter your password',
                            obscure: !_showPassword,
                            autofill: const [AutofillHints.password],
                            onSubmitted: (_) => _submit(),
                          ),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              SizedBox(
                                width: 16,
                                height: 16,
                                child: Checkbox(
                                  value: _showPassword,
                                  onChanged: (value) => setState(
                                    () => _showPassword = value ?? false,
                                  ),
                                  activeColor: AppColors.orange,
                                  materialTapTargetSize:
                                      MaterialTapTargetSize.shrinkWrap,
                                  visualDensity: VisualDensity.compact,
                                ),
                              ),
                              const SizedBox(width: 5),
                              const Text(
                                'Show password',
                                style: TextStyle(
                                  fontSize: 10,
                                  color: Color(0xFF716c67),
                                ),
                              ),
                            ],
                          ),
                          if (_error != null) ...[
                            const SizedBox(height: 8),
                            Text(
                              _error!,
                              style: const TextStyle(
                                fontSize: 11,
                                color: Color(0xFFb52d28),
                              ),
                            ),
                          ],
                          const SizedBox(height: 12),
                          SizedBox(
                            width: double.infinity,
                            height: 36,
                            child: AppButton(
                              label: _submitting
                                  ? 'SIGNING IN...'
                                  : 'SIGN IN TO ${_wsTitle.toUpperCase()}',
                              variant: AppButtonVariant.primary,
                              onPressed: _submitting ? null : _submit,
                              expanded: true,
                              height: 36,
                            ),
                          ),
                          const SizedBox(height: 10),
                          Center(
                            child: TextButton(
                              onPressed: _openForgotPasswordDialog,
                              style: TextButton.styleFrom(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 4,
                                ),
                                minimumSize: Size.zero,
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              ),
                              child: const Text(
                                'Forgot Password?',
                                style: TextStyle(
                                  fontSize: 11,
                                  color: AppColors.orangeDark,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _openForgotPasswordDialog() async {
    final emailCtrl = TextEditingController(
      text: _usernameController.text.contains('@')
          ? _usernameController.text.trim()
          : '',
    );
    final userCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    final confirmCtrl = TextEditingController();
    String? dialogError;
    bool busy = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Reset Password'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Verify your account email and username to set a new password.',
                  style: TextStyle(fontSize: 12, color: AppColors.muted),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(labelText: 'Account email'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: userCtrl,
                  decoration: const InputDecoration(labelText: 'Username'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: passCtrl,
                  obscureText: true,
                  decoration: const InputDecoration(
                    labelText: 'New password (min 8 chars)',
                  ),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: confirmCtrl,
                  obscureText: true,
                  decoration: const InputDecoration(
                    labelText: 'Confirm new password',
                  ),
                ),
                if (dialogError != null) ...[
                  const SizedBox(height: 8),
                  Text(
                    dialogError!,
                    style: const TextStyle(
                      fontSize: 11,
                      color: Color(0xFFb52d28),
                    ),
                  ),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: busy ? null : () => Navigator.of(ctx).pop(),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: busy
                  ? null
                  : () async {
                      if (emailCtrl.text.trim().isEmpty ||
                          userCtrl.text.trim().isEmpty) {
                        setDialogState(
                          () => dialogError = 'Enter both email and username.',
                        );
                        return;
                      }
                      if (passCtrl.text.length < 8) {
                        setDialogState(
                          () => dialogError =
                              'Password must be at least 8 characters.',
                        );
                        return;
                      }
                      if (passCtrl.text != confirmCtrl.text) {
                        setDialogState(
                          () => dialogError = 'Passwords do not match.',
                        );
                        return;
                      }
                      setDialogState(() {
                        busy = true;
                        dialogError = null;
                      });
                      try {
                        await widget.controller.repo.forgotPassword(
                          email: emailCtrl.text.trim(),
                          username: userCtrl.text.trim(),
                          newPassword: passCtrl.text,
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        if (mounted) {
                          _usernameController.text = emailCtrl.text.trim();
                          showAppToast(
                            context,
                            'Password updated. You can now sign in.',
                          );
                        }
                      } catch (e) {
                        setDialogState(() {
                          busy = false;
                          dialogError = e.toString();
                        });
                      }
                    },
              child: Text(busy ? 'Resetting…' : 'Reset password'),
            ),
          ],
        ),
      ),
    );
    emailCtrl.dispose();
    userCtrl.dispose();
    passCtrl.dispose();
    confirmCtrl.dispose();
  }

  double panelPadding(bool wide, double ratio) =>
      wide ? 340 * ratio : 28;

  Widget _fieldLabel(String text) => Padding(
        padding: const EdgeInsets.only(bottom: 5),
        child: Text(
          text,
          style: const TextStyle(fontSize: 10, color: Color(0xFF716c67)),
        ),
      );

  Widget _textField({
    required TextEditingController controller,
    required String hint,
    bool obscure = false,
    List<String>? autofill,
    ValueChanged<String>? onSubmitted,
  }) {
    return TextField(
      controller: controller,
      obscureText: obscure,
      autofillHints: autofill,
      onSubmitted: onSubmitted,
      style: const TextStyle(fontSize: 12, color: AppColors.ink),
      decoration: InputDecoration(
        hintText: hint,
        hintStyle: const TextStyle(fontSize: 10, color: Color(0xFF9a9791)),
        filled: true,
        fillColor: const Color(0xFFf1f0ef),
        isDense: true,
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 11, vertical: 10),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(7),
          borderSide: const BorderSide(color: Color(0xFFdedbd8)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(7),
          borderSide: const BorderSide(color: Color(0xFFdedbd8)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(7),
          borderSide: const BorderSide(color: Color(0xFFdc8a46), width: 1.3),
        ),
      ),
    );
  }
}

class _WorkspaceCardButton extends StatelessWidget {
  const _WorkspaceCardButton({
    required this.logoAsset,
    required this.title,
    required this.subtitle,
    required this.accent,
    required this.onTap,
  });

  final String logoAsset;
  final String title;
  final String subtitle;
  final Color accent;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      elevation: 2,
      shadowColor: const Color(0x14000000),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 18),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFE5DED5)),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(14),
                child: Image.asset(
                  logoAsset,
                  width: 56,
                  height: 56,
                  fit: BoxFit.cover,
                ),
              ),
              const SizedBox(height: 10),
              Text(
                title,
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: AppColors.ink,
                ),
              ),
              const SizedBox(height: 3),
              Text(
                subtitle,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 11,
                  color: Color(0xFF77716B),
                ),
              ),
              const SizedBox(height: 10),
              Text(
                'Enter Workspace →',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  color: accent,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
