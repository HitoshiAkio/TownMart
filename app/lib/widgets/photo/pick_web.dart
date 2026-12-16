import 'dart:async';
import 'dart:js_interop';

import 'package:web/web.dart' as web;

import 'pick_result.dart';

/// Opens the native file chooser on the web build and returns the chosen
/// picture as a data-URL — the same shape the prototype stored.
///
/// Mirrors the validation in `initProducts()`: image files only, max 1.2 MB.
Future<PickResult> pickImageFile() async {
  final input = (web.document.createElement('input') as web.HTMLInputElement)
    ..type = 'file'
    ..accept = 'image/*'
    ..style.display = 'none';
  web.document.body?.appendChild(input);

  final completer = Completer<PickResult>();

  final onChange = ((web.Event _) {
    if (completer.isCompleted) return;
    final files = input.files;
    final file = (files == null || files.length == 0) ? null : files.item(0);
    if (file == null) {
      completer.complete(const PickResult.cancelled());
      return;
    }
    if (!file.type.startsWith('image/')) {
      completer.complete(const PickResult.failed('Choose an image file.'));
      return;
    }
    if (file.size > 1200000) {
      completer.complete(
        const PickResult.failed('Choose a photo smaller than 1.2 MB.'),
      );
      return;
    }
    final reader = web.FileReader();
    reader.addEventListener(
      'load',
      ((web.Event _) {
        if (completer.isCompleted) return;
        final value = reader.result;
        if (value is JSString) {
          completer.complete(PickResult.ok(value.toDart));
        } else {
          completer.complete(const PickResult.cancelled());
        }
      }).toJS,
    );
    reader.readAsDataURL(file);
  }).toJS;

  input.addEventListener('change', onChange);
  input.click();

  try {
    return await completer.future.timeout(const Duration(minutes: 2));
  } on TimeoutException {
    return const PickResult.cancelled();
  } finally {
    input.removeEventListener('change', onChange);
    input.remove();
  }
}
