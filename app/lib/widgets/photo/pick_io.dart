import 'pick_result.dart';

/// Native builds have no `dart:html` file chooser without a plugin, so the
/// caller falls back to its "paste an image link" dialog.
Future<PickResult> pickImageFile() async => const PickResult.cancelled();
