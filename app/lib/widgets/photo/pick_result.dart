/// Outcome of a photo pick: either a data-URL, a validation problem to show
/// the user, or nothing (cancelled).
class PickResult {
  const PickResult._({this.dataUrl, this.problem});

  /// The chosen picture as a `data:` URL.
  final String? dataUrl;

  /// A user-facing validation message (e.g. "Choose an image file.").
  final String? problem;

  const PickResult.cancelled() : this._();

  const PickResult.ok(String url) : this._(dataUrl: url);

  const PickResult.failed(String message) : this._(problem: message);

  bool get cancelled => dataUrl == null && problem == null;
}
