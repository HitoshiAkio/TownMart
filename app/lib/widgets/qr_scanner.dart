import 'package:flutter/material.dart';

import '../core/theme.dart';
import 'common.dart';

/// Opens the static "QR code scanner" preview shared by the admin dashboard
/// and the staff inventory page. The camera is intentionally not connected —
/// exactly as in the original prototype.
Future<void> openQrScanner(
  BuildContext context, {
  required String helpText,
}) {
  return showDialog<void>(
    context: context,
    builder: (context) => QrScannerDialog(helpText: helpText),
  );
}

class QrScannerDialog extends StatefulWidget {
  const QrScannerDialog({super.key, required this.helpText});

  final String helpText;

  @override
  State<QrScannerDialog> createState() => _QrScannerDialogState();
}

class _QrScannerDialogState extends State<QrScannerDialog> {
  final _quantityController = TextEditingController(text: '1');

  @override
  void dispose() {
    _quantityController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 720),
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Eyebrow('Inventory tool'),
                          SizedBox(height: 4),
                          Text(
                            'QR code scanner',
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
                        style: TextStyle(fontSize: 22, color: AppColors.muted),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                LayoutBuilder(
                  builder: (context, constraints) {
                    final stacked = constraints.maxWidth < 560;
                    final preview = _cameraPreview();
                    final help = _help();
                    if (stacked) {
                      return Column(
                        children: [
                          preview,
                          const SizedBox(height: 12),
                          help,
                        ],
                      );
                    }
                    return Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(flex: 3, child: preview),
                        const SizedBox(width: 14),
                        Expanded(flex: 2, child: help),
                      ],
                    );
                  },
                ),
                const SizedBox(height: 18),
                _resultStep(),
                const SizedBox(height: 16),
                Align(
                  alignment: Alignment.centerRight,
                  child: AppButton(
                    label: 'Close',
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _cameraPreview() {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 26, horizontal: 16),
      decoration: BoxDecoration(
        color: const Color(0xFF2b2622),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        children: [
          Container(
            width: 132,
            height: 132,
            decoration: BoxDecoration(
              border: Border.all(color: AppColors.gold, width: 3),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Center(
              child: Text(
                '▦',
                style: TextStyle(fontSize: 40, color: AppColors.gold),
              ),
            ),
          ),
          const SizedBox(height: 16),
          const Text(
            'Camera preview',
            style: TextStyle(
              color: Colors.white,
              fontSize: 12,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 5),
          const Text(
            'Scanner connection will be added with the backend.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 10, color: Color(0xFFb9b2ab)),
          ),
        ],
      ),
    );
  }

  Widget _help() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.soft,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('⌗', style: TextStyle(fontSize: 20)),
          const SizedBox(height: 8),
          const Text(
            'Scan an item code',
            style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 6),
          Text(
            widget.helpText,
            style: const TextStyle(fontSize: 11, color: AppColors.muted),
          ),
          const SizedBox(height: 12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: const Color(0xFFfff6e7),
              borderRadius: BorderRadius.circular(8),
            ),
            child: const Text(
              'Camera access is not connected in this UI preview.',
              style: TextStyle(fontSize: 10, color: Color(0xFF8a6a3c)),
            ),
          ),
        ],
      ),
    );
  }

  Widget _resultStep() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 34,
                height: 34,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: const Color(0xFFeee6d9),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: const Text(
                  '02',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF806348),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'After a successful scan',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    SizedBox(height: 3),
                    Text(
                      'Review the product, then choose how many units to deduct.',
                      style: TextStyle(
                        fontSize: 11,
                        color: AppColors.muted,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFf7f3ed),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: const Text(
                    '▱',
                    style: TextStyle(fontSize: 18, color: Color(0xFFcf8a4b)),
                  ),
                ),
                const SizedBox(width: 10),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Scanned product',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      SizedBox(height: 2),
                      Text(
                        'Product details will appear here.',
                        style: TextStyle(
                          fontSize: 10,
                          color: AppColors.muted,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                const Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      'Available stock',
                      style: TextStyle(fontSize: 9, color: AppColors.muted),
                    ),
                    SizedBox(height: 2),
                    Text(
                      '— units',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 12,
            runSpacing: 12,
            crossAxisAlignment: WrapCrossAlignment.end,
            children: [
              SizedBox(
                width: 160,
                child: TextField(
                  controller: _quantityController,
                  enabled: false,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Quantity to deduct',
                  ),
                ),
              ),
              const Opacity(
                opacity: 0.45,
                child: AppButton(
                  label: 'Confirm deduction',
                  variant: AppButtonVariant.remove,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          const Text(
            'A shared product QR code identifies the item; enter the number of '
            'units to take.',
            style: TextStyle(fontSize: 10, color: AppColors.muted),
          ),
        ],
      ),
    );
  }
}
