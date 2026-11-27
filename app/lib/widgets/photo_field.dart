import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'common.dart';
import 'photo/pick_io.dart'
    if (dart.library.js_interop) 'photo/pick_web.dart'
    if (dart.library.html) 'photo/pick_web.dart';
import 'photo/pick_result.dart';

/// Picks a picture and returns it as a data-URL.
///
/// The web build opens the native file chooser (with the prototype's
/// image-only / 1.2 MB rules). Native builds have no file chooser without a
/// plugin, so they fall back to pasting an image link.
Future<String?> choosePhoto(BuildContext context) async {
  final result = await pickImageFile();
  if (result.problem != null) {
    showAppToast(context, result.problem!);
    return null;
  }
  if (result.dataUrl != null) return result.dataUrl;
  if (kIsWeb) return null;

  final controller = TextEditingController();
  final url = await showDialog<String>(
    context: context,
    builder: (context) => AlertDialog(
      title: const Text('Add photo'),
      content: TextField(
        controller: controller,
        autofocus: true,
        keyboardType: TextInputType.url,
        decoration: const InputDecoration(
          hintText: 'Paste an image link',
        ),
        onSubmitted: (value) => Navigator.of(context).pop(value.trim()),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        TextButton(
          onPressed: () => Navigator.of(context).pop(controller.text.trim()),
          child: const Text('Use photo'),
        ),
      ],
    ),
  );
  controller.dispose();
  if (url == null || url.isEmpty) return null;
  return url;
}

/// Dashed photo drop-zone used by the product, staff product, and request
/// forms (`.photo-drop`).
class PhotoField extends StatelessWidget {
  const PhotoField({
    super.key,
    required this.dataUrl,
    required this.onChanged,
    this.width = 132,
    this.height = 132,
    this.hint = 'Add photo',
  });

  final String dataUrl;
  final ValueChanged<String?> onChanged;
  final double width;
  final double height;
  final String hint;

  @override
  Widget build(BuildContext context) {
    final provider = photoProvider(dataUrl);
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: () async {
            final picked = await choosePhoto(context);
            if (picked != null) onChanged(picked);
          },
          child: CustomPaint(
            painter: _DashedBorderPainter(),
            child: SizedBox(
              width: width,
              height: height,
              child: provider == null
                  ? Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Text(
                          '＋',
                          style: TextStyle(
                            fontSize: 26,
                            color: Color(0xFFb9b0a4),
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          hint,
                          style: const TextStyle(
                            fontSize: 10,
                            color: Color(0xFF8b8177),
                          ),
                        ),
                      ],
                    )
                  : ClipRRect(
                      borderRadius: BorderRadius.circular(12),
                      child: Image(
                        image: provider,
                        fit: BoxFit.cover,
                        width: double.infinity,
                        height: double.infinity,
                        errorBuilder: (_, __, ___) => const Center(
                          child: Text(
                            '＋',
                            style: TextStyle(
                              fontSize: 26,
                              color: Color(0xFFb9b0a4),
                            ),
                          ),
                        ),
                      ),
                    ),
            ),
          ),
        ),
        if (provider != null) ...[
          const SizedBox(height: 8),
          AppButton(
            label: '↺ Reset photo',
            onPressed: () => onChanged(null),
          ),
        ],
      ],
    );
  }
}

class _DashedBorderPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = const Color(0xFFd8cfc2)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;

    final rrect = RRect.fromRectAndRadius(
      Offset.zero & size,
      const Radius.circular(12),
    );
    final path = Path()..addRRect(rrect);
    const dash = 6.0;
    const gap = 5.0;
    for (final metric in path.computeMetrics()) {
      var distance = 0.0;
      while (distance < metric.length) {
        canvas.drawPath(
          metric.extractPath(distance, distance + dash),
          paint,
        );
        distance += dash + gap;
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
