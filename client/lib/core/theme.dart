import 'package:flutter/material.dart';

/// Design tokens transcribed from `styles.css` so the Flutter build looks like
/// the original browser prototype on both web and mobile.
class AppColors {
  AppColors._();

  static const ink = Color(0xFF302923);
  static const muted = Color(0xFF837B72);
  static const paper = Color(0xFFFFFFFF);
  static const orange = Color(0xFFE77C1F);
  static const orangeDark = Color(0xFFCC6417);
  static const gold = Color(0xFFDFA51C);
  static const green = Color(0xFF71834E);
  static const sage = Color(0xFFCFD2BA);
  static const soft = Color(0xFFF6F2E9);
  static const line = Color(0xFFE9E3D8);
  static const red = Color(0xFFE53832);

  // Login screen
  static const loginBackdrop = Color(0xFF1D1D1D);
  static const loginOrange = Color(0xFFF5A242);
  static const loginArt = Color(0xFFF4DDC5);
  static const loginPanel = Color(0xFFDEDEDC);

  // App shell
  static const frame = Color(0xFFD9D9D8);
  static const frameTop = Color(0xFFE4E4E3);
  static const frameBlob = Color(0xFFCDD2B8);
  static const headerRule = Color(0xFFB5B6B1);
  static const contentPanel = Color(0xFFCECECE);
  static const statPanel = Color(0xFFE2E2E2);
  static const noticePanel = Color(0xFFD7D7D6);
  static const noticeRule = Color(0xFFB7B7B5);
  static const noticeIconBg = Color(0xFFEDF1E5);
  static const sectionRule = Color(0xFFB7B7B6);

  // Controls
  static const fieldBorder = Color(0xFFBDBDBB);
  static const fieldFill = Color(0xFFECECEB);
  static const selectFill = Color(0xFFE8E8E7);
  static const softButton = Color(0xFFECECEA);
  static const softButtonBorder = Color(0xFFC2C2BF);
  static const softButtonInk = Color(0xFF777777);
  static const removeButton = Color(0xFFF5EDED);
  static const removeButtonBorder = Color(0xFFE4A6A1);
  static const removeButtonInk = Color(0xFFC33832);
  static const solidRemove = Color(0xFFD72F2F);
  static const cancelBorder = Color(0xFFE94A43);
  static const cancelInk = Color(0xFFD62E2B);

  // Cards
  static const cardBorder = Color(0xFFE2DFD8);
  static const cardPhotoBg = Color(0xFFF7F3ED);
  static const cardPhotoInk = Color(0xFFCF8A4B);
  static const stockOkBg = Color(0xFFE7F1E4);
  static const stockOkInk = Color(0xFF5C874F);
  static const stockLowBg = Color(0xFFFFF0DC);
  static const stockLowInk = Color(0xFFB96827);
  static const priceInk = Color(0xFF63452F);
  static const detailInk = Color(0xFF93877B);
  static const codeInk = Color(0xFF79736E);

  // Dialogs
  static const dialogCloseBg = Color(0xFFF4EEE7);
  static const dialogCloseInk = Color(0xFF66584B);
  static const formLabel = Color(0xFF43382F);
  static const formInputInk = Color(0xFF392F28);
  static const formMessage = Color(0xFF9B5030);
  static const confirmIconBg = Color(0xFFFFF1DF);
  static const confirmIconInk = Color(0xFFCA5A2E);

  // Charts
  static const chartBars = [Color(0xFFD87513), Color(0xFF71834E), Color(0xFF4B87A5), Color(0xFFA35B87), Color(0xFFD6A321)];
  static const statBar = Color(0xFFD77810);

  // Misc
  static const statNumber = Color(0xFF666666);
  static const statCaption = Color(0xFF807C76);
  static const brandSeal = Color(0xFF74984A);
}

/// Typography sizes taken from the original CSS (14px Arial base).
class AppText {
  AppText._();

  static const base = TextStyle(
    fontSize: 14,
    height: 1.4,
    color: AppColors.ink,
    letterSpacing: 0,
  );

  static const eyebrow = TextStyle(
    fontSize: 10,
    letterSpacing: 1.45,
    fontWeight: FontWeight.w700,
    color: AppColors.orangeDark,
  );

  static const pageTitle = TextStyle(
    fontSize: 24,
    fontWeight: FontWeight.w500,
    color: AppColors.ink,
  );

  static const codeInk = TextStyle(fontSize: 9, color: AppColors.codeInk);

  static const dialogTitle = TextStyle(
    fontSize: 21,
    fontWeight: FontWeight.w700,
    color: AppColors.ink,
  );

  static const small = TextStyle(fontSize: 12, color: AppColors.ink);
  static const tiny = TextStyle(fontSize: 10, color: AppColors.muted);
  static const micro = TextStyle(fontSize: 9, color: AppColors.detailInk);
}

class AppTheme {
  AppTheme._();

  static ThemeData light() {
    final baseText = AppText.base;
    return ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: AppColors.loginBackdrop,
      colorScheme: ColorScheme.fromSeed(
        seedColor: AppColors.orange,
        brightness: Brightness.light,
        primary: AppColors.orange,
        secondary: AppColors.gold,
        error: AppColors.red,
        surface: AppColors.paper,
      ),
      fontFamily: 'Arial',
      textTheme: TextTheme(
        bodyMedium: baseText,
        bodySmall: baseText.copyWith(fontSize: 12),
        labelMedium: baseText.copyWith(fontSize: 11),
      ),
      splashFactory: InkRipple.splashFactory,
      inputDecorationTheme: InputDecorationTheme(
        isDense: true,
        filled: true,
        fillColor: AppColors.paper,
        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(9),
          borderSide: const BorderSide(color: AppColors.orange),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(9),
          borderSide: const BorderSide(color: AppColors.orange, width: 1.6),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(9),
          borderSide: const BorderSide(color: AppColors.red),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(9),
          borderSide: const BorderSide(color: AppColors.red, width: 1.6),
        ),
        hintStyle: const TextStyle(fontSize: 12, color: AppColors.muted),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: AppColors.paper,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
      snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: AppColors.orange,
          foregroundColor: Colors.white,
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 10),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          textStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.softButtonInk,
          backgroundColor: AppColors.softButton,
          side: const BorderSide(color: AppColors.softButtonBorder),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          textStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: AppColors.softButtonInk,
          textStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600),
        ),
      ),
      checkboxTheme: CheckboxThemeData(
        fillColor: WidgetStateProperty.all(AppColors.orange),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(4)),
      ),
    );
  }
}

/// Button variants mirroring `.button`, `.button-soft`, `.button-remove`,
/// `.button-cancel` and `.solid-remove`.
enum AppButtonVariant { primary, soft, remove, cancel, solidRemove }

class AppButton extends StatelessWidget {
  const AppButton({
    super.key,
    required this.label,
    this.onPressed,
    this.variant = AppButtonVariant.soft,
    this.icon,
    this.expanded = false,
    this.busy = false,
    this.dense = false,
    this.active = false,
    this.disabled = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final AppButtonVariant variant;
  final IconData? icon;
  final bool expanded;
  final bool busy;
  final bool dense;
  final bool active;
  final bool disabled;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null && !busy && !disabled;
    final child = busy
        ? const SizedBox(
            width: 13,
            height: 13,
            child: CircularProgressIndicator(strokeWidth: 1.6, color: Colors.white),
          )
        : Row(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (icon != null) ...[
                Icon(icon, size: 13),
                const SizedBox(width: 5),
              ],
              Text(label, maxLines: 1, overflow: TextOverflow.ellipsis),
            ],
          );

    final padding = EdgeInsets.symmetric(
      horizontal: dense ? 10 : 15,
      vertical: dense ? 7 : 9,
    );
    const textStyle = TextStyle(fontSize: 11, fontWeight: FontWeight.w700);

    final Widget button;
    switch (variant) {
      case AppButtonVariant.primary:
        button = FilledButton(
          onPressed: enabled ? onPressed : null,
          style: FilledButton.styleFrom(
            backgroundColor:
                enabled ? AppColors.orange : AppColors.orange.withValues(alpha: .45),
            disabledBackgroundColor: AppColors.orange.withValues(alpha: .45),
            foregroundColor: Colors.white,
            padding: padding,
            textStyle: textStyle,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          ),
          child: child,
        );
      case AppButtonVariant.soft:
        if (active) {
          button = FilledButton(
            onPressed: enabled ? onPressed : null,
            style: FilledButton.styleFrom(
              backgroundColor: AppColors.orange,
              foregroundColor: Colors.white,
              padding: padding,
              textStyle: textStyle,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(18),
              ),
            ),
            child: child,
          );
        } else {
          button = OutlinedButton(
            onPressed: enabled ? onPressed : null,
            style: OutlinedButton.styleFrom(
              backgroundColor: AppColors.softButton,
              foregroundColor: AppColors.softButtonInk,
              disabledForegroundColor:
                  AppColors.softButtonInk.withValues(alpha: .5),
              side: const BorderSide(color: AppColors.softButtonBorder),
              padding: padding,
              textStyle: textStyle,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(18),
              ),
            ),
            child: child,
          );
        }
      case AppButtonVariant.remove:
        button = OutlinedButton(
          onPressed: enabled ? onPressed : null,
          style: OutlinedButton.styleFrom(
            backgroundColor: AppColors.removeButton,
            foregroundColor: AppColors.removeButtonInk,
            disabledForegroundColor: AppColors.removeButtonInk.withValues(alpha: .45),
            side: const BorderSide(color: AppColors.removeButtonBorder),
            padding: padding,
            textStyle: textStyle,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          ),
          child: child,
        );
      case AppButtonVariant.cancel:
        button = OutlinedButton(
          onPressed: enabled ? onPressed : null,
          style: OutlinedButton.styleFrom(
            backgroundColor: Colors.white,
            foregroundColor: AppColors.cancelInk,
            side: const BorderSide(color: AppColors.cancelBorder),
            padding: padding,
            textStyle: textStyle,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          ),
          child: child,
        );
      case AppButtonVariant.solidRemove:
        button = FilledButton(
          onPressed: enabled ? onPressed : null,
          style: FilledButton.styleFrom(
            backgroundColor: enabled
                ? AppColors.solidRemove
                : AppColors.solidRemove.withValues(alpha: .45),
            foregroundColor: Colors.white,
            padding: padding,
            textStyle: textStyle,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          ),
          child: child,
        );
    }

    if (expanded) return SizedBox(width: double.infinity, child: button);
    return button;
  }
}

/// Pill-shaped search field (`.search-control`).
class AppSearchField extends StatelessWidget {
  const AppSearchField({
    super.key,
    required this.controller,
    this.hint = 'Search',
    this.onChanged,
    this.width = 170,
  });

  final TextEditingController controller;
  final String hint;
  final ValueChanged<String>? onChanged;
  final double width;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: width,
      child: TextField(
        controller: controller,
        onChanged: onChanged,
        style: const TextStyle(fontSize: 11, color: AppColors.ink),
        decoration: InputDecoration(
          hintText: hint,
          isDense: true,
          filled: true,
          fillColor: AppColors.fieldFill,
          contentPadding:
              const EdgeInsets.symmetric(horizontal: 11, vertical: 8),
          prefixIcon: const Icon(Icons.search, size: 14, color: Color(0xFF777777)),
          prefixIconConstraints:
              const BoxConstraints(minWidth: 28, minHeight: 0),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(15),
            borderSide: const BorderSide(color: AppColors.fieldBorder),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(15),
            borderSide: const BorderSide(color: AppColors.orange),
          ),
        ),
      ),
    );
  }
}

/// Compact rounded dropdown (`.inventory-tools select`).
class AppSelect<T> extends StatelessWidget {
  const AppSelect({
    super.key,
    required this.items,
    required this.value,
    required this.onChanged,
    this.width,
    this.hint,
  });

  final List<DropdownMenuItem<T>> items;
  final T? value;
  final ValueChanged<T?> onChanged;
  final double? width;
  final String? hint;

  @override
  Widget build(BuildContext context) {
    final field = DropdownButtonFormField<T>(
      initialValue: value,
      items: items,
      onChanged: onChanged,
      isExpanded: true,
      hint: hint == null ? null : Text(hint!, style: AppText.tiny),
      style: const TextStyle(fontSize: 11, color: Color(0xFF666666)),
      dropdownColor: AppColors.selectFill,
      decoration: InputDecoration(
        isDense: true,
        filled: true,
        fillColor: AppColors.selectFill,
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(15),
          borderSide: const BorderSide(color: AppColors.fieldBorder),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(15),
          borderSide: const BorderSide(color: AppColors.orange),
        ),
      ),
    );
    if (width == null) return field;
    return SizedBox(width: width, child: field);
  }
}
