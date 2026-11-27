import 'package:flutter/material.dart';

/// Colour palette ported from the original `styles.css` design tokens.
class AppColors {
  AppColors._();

  static const ink = Color(0xFF302923);
  static const muted = Color(0xFF837b72);
  static const paper = Color(0xFFFFFFFF);

  static const orange = Color(0xFFe77c1f);
  static const orangeDark = Color(0xFFcc6417);
  static const orangeSoft = Color(0xFFd87513);
  static const gold = Color(0xFFdfa51c);
  static const green = Color(0xFF71834e);
  static const sage = Color(0xFFcfd2ba);
  static const soft = Color(0xFFf6f2e9);
  static const line = Color(0xFFe9e3d8);
  static const red = Color(0xFFe53832);

  /// Outer page canvas (the dark backdrop behind the app frame).
  static const canvasDark = Color(0xFF1d1d1d);

  /// Full-viewport page background used by every screen.
  static const page = Color(0xFFd0d4bd);

  /// Admin / shared app frame.
  static const frame = Color(0xFFd9d9d8);
  static const frameAlt = Color(0xFFd9d9d8);

  /// Staff frame tint.
  static const staffFrame = Color(0xFFd0d4bd);

  /// Inner content surfaces.
  static const content = Color(0xFFcecece);
  static const statSurface = Color(0xFFe2e2e2);
  static const noticeSurface = Color(0xFFd7d7d6);

  /// Login screen.
  static const loginBg = Color(0xFFf5a242);
  static const loginPanel = Color(0xFFdededc);
  static const loginTopline = Color(0xFFe77c1f);

  /// Admin panel chrome.
  static const sidebar = Color(0xFFd87316);
  static const sidebarActive = Color(0xFFF8ad26);
  static const accountRow = Color(0xFFd87513);

  /// Status badges.
  static const badgeOkBg = Color(0xFFe8f3e6);
  static const badgeOkFg = Color(0xFF45834c);
  static const badgeLowBg = Color(0xFFfff1df);
  static const badgeLowFg = Color(0xFF9d5014);
  static const badgeOutBg = Color(0xFFfce9e6);
  static const badgeOutFg = Color(0xFFb5423a);

  /// Avatar fallback.
  static const avatarBg = Color(0xFFf2d6bd);
  static const avatarFg = Color(0xFF8a4829);

  /// Chart palette (best-day series).
  static const chartPalette = <Color>[
    Color(0xFFd87513),
    Color(0xFF71834e),
    Color(0xFF4b87a5),
    Color(0xFFa35b87),
    Color(0xFFd6a321),
  ];
}

/// Shared text sizing that mirrors the original stylesheet's type scale.
class AppText {
  AppText._();

  static const body = TextStyle(fontSize: 14, color: AppColors.ink, height: 1.35);
  static const eyebrow = TextStyle(
    fontSize: 10,
    letterSpacing: 1.45,
    color: AppColors.orangeDark,
    fontWeight: FontWeight.w800,
  );
  static const muted10 = TextStyle(fontSize: 10, color: AppColors.muted);
  static const muted11 = TextStyle(fontSize: 11, color: AppColors.muted);
  static const title = TextStyle(
    fontSize: 24,
    fontWeight: FontWeight.w500,
    color: AppColors.ink,
  );
}

ThemeData buildAppTheme() {
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(
      seedColor: AppColors.orange,
      primary: AppColors.orange,
      secondary: AppColors.gold,
      surface: AppColors.paper,
    ),
    scaffoldBackgroundColor: AppColors.page,
    fontFamily: null,
  );

  return base.copyWith(
    textTheme: base.textTheme.apply(
      bodyColor: AppColors.ink,
      displayColor: AppColors.ink,
    ),
    inputDecorationTheme: const InputDecorationTheme(
      isDense: true,
      contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.all(Radius.circular(8)),
        borderSide: BorderSide(color: AppColors.line),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.all(Radius.circular(8)),
        borderSide: BorderSide(color: AppColors.line),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.all(Radius.circular(8)),
        borderSide: BorderSide(color: AppColors.orange, width: 1.4),
      ),
    ),
    dialogTheme: const DialogThemeData(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(16)),
      ),
      backgroundColor: AppColors.paper,
    ),
    snackBarTheme: const SnackBarThemeData(
      backgroundColor: AppColors.ink,
      contentTextStyle: TextStyle(fontSize: 12, color: Colors.white),
      behavior: SnackBarBehavior.floating,
    ),
  );
}
