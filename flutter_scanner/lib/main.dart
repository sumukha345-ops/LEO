import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

const String supabaseUrl = 'https://cqzclytebeqpdyytsaxy.supabase.co';
const String supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxemNseXRlYmVxcGR5eXRzYXh5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY3OTM2MjAsImV4cCI6MjEwMjM2OTYyMH0.z3MfpjJZypdZyvi22oPEzlSDsYrduQeEoplIHMlo87k';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    await Supabase.initialize(
      url: supabaseUrl,
      anonKey: supabaseAnonKey,
    );
  } catch (e) {
    debugPrint('Supabase init error: $e');
  }
  runApp(const ConcertScannerApp());
}

class ConcertScannerApp extends StatelessWidget {
  const ConcertScannerApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'LEO Attend',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark().copyWith(
        scaffoldBackgroundColor: const Color(0xFF090D16),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFF06B6D4),
          surface: Color(0xFF0F172A),
        ),
      ),
      home: const SplashScreen(),
    );
  }
}

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  @override
  void initState() {
    super.initState();
    // 1 Second Duration Splash Screen
    Timer(const Duration(seconds: 1), () {
      if (mounted) {
        Navigator.of(context).pushReplacement(
          PageRouteBuilder(
            pageBuilder: (_, __, ___) => const ScannerHomeScreen(),
            transitionDuration: const Duration(milliseconds: 300),
            transitionsBuilder: (_, animation, __, child) {
              return FadeTransition(opacity: animation, child: child);
            },
          ),
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF09090B),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 110,
              height: 110,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFF18181B),
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: const Color(0xFFFFB82E), width: 2),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFFFFB82E).withOpacity(0.3),
                    blurRadius: 20,
                    spreadRadius: 2,
                  )
                ],
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: Image.asset('assets/logo.png', fit: BoxFit.contain),
              ),
            ),
            const SizedBox(height: 24),
            const Text(
              'LEO ATTEND',
              style: TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.w800,
                letterSpacing: 2,
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 6),
            const Text(
              'Concert Gate System',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                letterSpacing: 1,
                color: Color(0xFFFFB82E),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

enum ScanMode { entry, exit }

class ScannerHomeScreen extends StatefulWidget {
  const ScannerHomeScreen({super.key});

  @override
  State<ScannerHomeScreen> createState() => _ScannerHomeScreenState();
}

class _ScannerHomeScreenState extends State<ScannerHomeScreen> {
  ScanMode _mode = ScanMode.entry;
  final TextEditingController _usnController = TextEditingController();
  final MobileScannerController _cameraController = MobileScannerController();
  bool _isScanProcessing = false;

  String _concertName = 'NIRVANA 2026';
  String? _logoUrl;

  // Non-blocking Top Status Banner
  String? _bannerTitle;
  String? _bannerMessage;
  Color _bannerColor = Colors.green;
  bool _showBanner = false;
  Timer? _bannerTimer;

  Timer? _concertSyncTimer;

  void _resetUsnController() {
    _usnController.clear();
  }

  @override
  void initState() {
    super.initState();
    _resetUsnController();
    _fetchConcertDetails();
    // Auto-sync admin concert name and logo updates from Supabase every 3 seconds
    _concertSyncTimer = Timer.periodic(const Duration(seconds: 3), (_) {
      if (mounted) _fetchConcertDetails();
    });
  }

  Future<void> _fetchConcertDetails() async {
    try {
      final client = Supabase.instance.client;
      final res = await client.from('concerts').select('name, logo_url').order('updated_at', ascending: false).limit(1).maybeSingle();
      if (res != null) {
        if (mounted) {
          setState(() {
            if (res['name'] != null && (res['name'] as String).trim().isNotEmpty) {
              _concertName = res['name'];
            }
            _logoUrl = res['logo_url'];
          });
        }
      }
    } catch (e) {
      debugPrint('Error fetching concert details: $e');
    }
  }

  @override
  void dispose() {
    _concertSyncTimer?.cancel();
    _bannerTimer?.cancel();
    _cameraController.dispose();
    _usnController.dispose();
    super.dispose();
  }

  void _showTopBanner(String title, String message, Color color) {
    _bannerTimer?.cancel();
    setState(() {
      _bannerTitle = title;
      _bannerMessage = message;
      _bannerColor = color;
      _showBanner = true;
    });

    _bannerTimer = Timer(const Duration(milliseconds: 2200), () {
      if (mounted) {
        setState(() {
          _showBanner = false;
        });
      }
    });
  }

  // State tracking
  final Map<String, int> _studentCycles = {};
  final Map<String, String> _studentStatus = {};
  final Map<String, bool> _studentFinalExit = {};

  String _cleanUsn(String raw) {
    var s = raw.trim().toUpperCase();
    // Strip AIM / GS1 symbology prefixes like ]C1, }C1, ~C1, ]C, }C, etc.
    s = s.replaceAll(RegExp(r'^[\]\}~][A-Z0-9]{1,3}'), '');
    s = s.replaceAll(RegExp(r'^[^A-Z0-9]+'), '');
    s = s.replaceAll(RegExp(r'[^A-Z0-9]+$'), '');

    if (s.isEmpty) return s;

    // Enforce 4MC prefix for all USNs
    if (!s.startsWith('4MC')) {
      if (s.startsWith('MC')) {
        s = '4$s';
      } else {
        s = '4MC$s';
      }
    }
    return s;
  }

  void _handleUsnProcess(String rawUsn) async {
    final usn = _cleanUsn(rawUsn);
    _resetUsnController(); // Automatically reset textfield back to 4MC ready for next input
    if (usn.isEmpty || usn == '4MC') return;

    if (_mode == ScanMode.entry) {
      await _processSupabaseScan(usn, 'ENTRY', true);
    } else {
      // EXIT MODE - Prompt Return Intention
      _showExitReturnDialog(usn);
    }
  }

  Future<void> _processSupabaseScan(String rawUsn, String action, bool returnIntent) async {
    final usn = _cleanUsn(rawUsn);
    if (usn.isEmpty) return;

    try {
      HapticFeedback.mediumImpact();
      final client = Supabase.instance.client;

      // Resolve active concert
      final concertRes = await client.from('concerts').select('id, name, logo_url').order('updated_at', ascending: false).limit(1).maybeSingle();
      String? concertId = concertRes?['id'];
      if (concertRes != null && concertRes['name'] != null && (concertRes['name'] as String).trim().isNotEmpty) {
        if (mounted) {
          setState(() {
            _concertName = concertRes['name'];
            _logoUrl = concertRes['logo_url'];
          });
        }
      }

      if (concertId == null) {
        final newConcert = await client.from('concerts').upsert({
          'name': 'NIRVANA 2026',
          'venue': 'Main Campus Stadium',
          'max_cycles': 3,
          'status': 'ACTIVE'
        }).select().maybeSingle();
        concertId = newConcert?['id'];
      }

      // 1. Resolve student (exact usn or barcode match)
      final studentRes = await client
          .from('students')
          .select()
          .or('usn.eq.$usn,barcode_value.eq.$usn')
          .limit(1)
          .maybeSingle();

      String? studentId = studentRes?['id'];
      String studentName = studentRes?['name'] ?? usn;

      // Auto create student if barcode scanned is not yet registered in students table
      if (studentId == null) {
        final newSt = await client.from('students').upsert({
          'usn': usn,
          'name': usn,
          'department': 'GENERAL',
          'semester': '1',
          'barcode_value': usn,
          'is_active': true
        }, onConflict: 'usn').select().maybeSingle();
        studentId = newSt?['id'];
        studentName = newSt?['name'] ?? usn;
      }

      final currentStatus = _studentStatus[usn] ?? 'OUTSIDE';
      final currentCycles = _studentCycles[usn] ?? 0;
      final isFinal = _studentFinalExit[usn] ?? false;

      if (action == 'ENTRY') {
        if (currentStatus == 'INSIDE') {
          HapticFeedback.vibrate();
          _showTopBanner('ENTRY DENIED ✕', '$studentName is ALREADY INSIDE', Colors.amber);
          return;
        }
        if (isFinal) {
          HapticFeedback.vibrate();
          _showTopBanner('ENTRY DENIED ✕', '$studentName completed FINAL EXIT', Colors.red);
          return;
        }
        if (currentCycles >= 3) {
          HapticFeedback.vibrate();
          _showTopBanner('ENTRY DENIED ✕', 'Maximum 3 return cycles reached ($usn)', Colors.red);
          return;
        }

        setState(() {
          _studentStatus[usn] = 'INSIDE';
        });

        if (studentId != null && concertId != null) {
          await client.from('movement_state').upsert({
            'concert_id': concertId,
            'student_id': studentId,
            'current_status': 'INSIDE',
            'last_entry_at': DateTime.now().toIso8601String(),
            'updated_at': DateTime.now().toIso8601String(),
          }, onConflict: 'concert_id,student_id');

          await client.from('movement_logs').insert({
            'concert_id': concertId,
            'student_id': studentId,
            'usn': usn,
            'action': 'ENTRY',
            'cycle_number': currentCycles,
            'return_intent': true,
            'scanned_at': DateTime.now().toIso8601String(),
          });
        }

        _showTopBanner('ENTRY ALLOWED ✓', '$studentName ($usn) • Cycle $currentCycles / 3', Colors.green);
      } else {
        // EXIT
        if (currentStatus == 'OUTSIDE') {
          HapticFeedback.vibrate();
          _showTopBanner('EXIT DENIED ✕', '$studentName is ALREADY OUTSIDE', Colors.amber);
          return;
        }

        int nextCycles = returnIntent ? currentCycles + 1 : currentCycles;
        bool isFinalExit = !returnIntent;

        setState(() {
          _studentStatus[usn] = 'OUTSIDE';
          _studentCycles[usn] = nextCycles;
          _studentFinalExit[usn] = isFinalExit;
        });

        if (studentId != null && concertId != null) {
          await client.from('movement_state').upsert({
            'concert_id': concertId,
            'student_id': studentId,
            'current_status': 'OUTSIDE',
            'cycles_completed': nextCycles,
            'final_exit': isFinalExit,
            'return_allowed': !isFinalExit && nextCycles < 3,
            'last_exit_at': DateTime.now().toIso8601String(),
            'updated_at': DateTime.now().toIso8601String(),
          }, onConflict: 'concert_id,student_id');

          await client.from('movement_logs').insert({
            'concert_id': concertId,
            'student_id': studentId,
            'usn': usn,
            'action': 'EXIT',
            'cycle_number': nextCycles,
            'return_intent': returnIntent,
            'scanned_at': DateTime.now().toIso8601String(),
          });
        }

        if (returnIntent) {
          _showTopBanner('EXIT RECORDED', '$studentName • Return Allowed (Cycle $nextCycles/3)', Colors.amber);
        } else {
          _showTopBanner('FINAL EXIT RECORDED', '$studentName • Re-entry PERMANENTLY BLOCKED', Colors.red);
        }
      }
    } catch (e) {
      debugPrint('Supabase scan sync error: $e');
    }
  }

  void _showExitReturnDialog(String usn) {
    final cycles = _studentCycles[usn] ?? 0;
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF0F172A),
        title: const Text('WILL THE STUDENT RETURN?', style: TextStyle(fontWeight: FontWeight.bold)),
        content: Text('USN: $usn\nCurrent Cycle: $cycles / 3'),
        actions: [
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.amber),
            onPressed: () {
              Navigator.pop(ctx);
              _processSupabaseScan(usn, 'EXIT', true);
            },
            child: const Text('YES, WILL RETURN', style: TextStyle(color: Colors.black, fontWeight: FontWeight.bold)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            onPressed: () {
              Navigator.pop(ctx);
              _processSupabaseScan(usn, 'EXIT', false);
            },
            child: const Text('NO, FINAL EXIT', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isEntry = _mode == ScanMode.entry;

    return Scaffold(
      appBar: AppBar(
        backgroundColor: const Color(0xFF0F172A),
        title: Row(
          children: [
            Container(
              margin: const EdgeInsets.only(right: 10),
              width: 32,
              height: 32,
              child: ClipRRect(
                borderRadius: BorderRadius.circular(6),
                child: (_logoUrl != null && _logoUrl!.isNotEmpty && _logoUrl!.startsWith('http'))
                    ? Image.network(_logoUrl!, fit: BoxFit.cover)
                    : Image.asset('assets/logo.png', fit: BoxFit.cover, errorBuilder: (_, __, ___) => const Icon(Icons.security, color: Colors.amberAccent)),
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(_concertName, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                const Text('GATE SCANNER — ONLINE', style: TextStyle(fontSize: 10, color: Colors.greenAccent)),
              ],
            ),
          ],
        ),
      ),
      body: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          children: [
            // Non-Blocking Top Alert Banner
            if (_showBanner) ...[
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                margin: const EdgeInsets.only(bottom: 12),
                decoration: BoxDecoration(
                  color: _bannerColor.withOpacity(0.95),
                  borderRadius: BorderRadius.circular(12),
                  boxShadow: [
                    BoxShadow(color: _bannerColor.withOpacity(0.4), blurRadius: 10, spreadRadius: 1)
                  ],
                ),
                child: Row(
                  children: [
                    Icon(
                      _bannerColor == Colors.green ? Icons.check_circle_rounded : Icons.warning_amber_rounded,
                      color: Colors.white,
                      size: 28,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _bannerTitle ?? '',
                            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 15),
                          ),
                          if (_bannerMessage != null) ...[
                            const SizedBox(height: 2),
                            Text(
                              _bannerMessage!,
                              style: const TextStyle(color: Colors.white70, fontSize: 12),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
            // Mode Toggle Selector
            Container(
              decoration: BoxDecoration(
                color: const Color(0xFF0F172A),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.white10),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: GestureDetector(
                      onTap: () => setState(() => _mode = ScanMode.entry),
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        decoration: BoxDecoration(
                          color: isEntry ? Colors.green.withOpacity(0.2) : Colors.transparent,
                          borderRadius: BorderRadius.circular(12),
                          border: isEntry ? Border.all(color: Colors.green) : null,
                        ),
                        child: const Center(
                          child: Text('ENTRY MODE', style: TextStyle(color: Colors.greenAccent, fontWeight: FontWeight.bold)),
                        ),
                      ),
                    ),
                  ),
                  Expanded(
                    child: GestureDetector(
                      onTap: () => setState(() => _mode = ScanMode.exit),
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        decoration: BoxDecoration(
                          color: !isEntry ? Colors.amber.withOpacity(0.2) : Colors.transparent,
                          borderRadius: BorderRadius.circular(12),
                          border: !isEntry ? Border.all(color: Colors.amber) : null,
                        ),
                        child: const Center(
                          child: Text('EXIT MODE', style: TextStyle(color: Colors.amberAccent, fontWeight: FontWeight.bold)),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            // MobileScanner Viewport Box
            Expanded(
              child: Container(
                width: double.infinity,
                decoration: BoxDecoration(
                  color: Colors.black,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: isEntry ? Colors.green : Colors.amber, width: 2),
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(14),
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      MobileScanner(
                        controller: _cameraController,
                        onDetect: (capture) {
                          if (_isScanProcessing) return;
                          final List<Barcode> barcodes = capture.barcodes;
                          for (final barcode in barcodes) {
                            final String? code = barcode.rawValue;
                            if (code != null && code.trim().isNotEmpty) {
                              _isScanProcessing = true;
                              _handleUsnProcess(code);
                              Future.delayed(const Duration(seconds: 2), () {
                                if (mounted) setState(() => _isScanProcessing = false);
                              });
                              break;
                            }
                          }
                        },
                      ),
                      Container(
                        width: 250,
                        height: 180,
                        decoration: BoxDecoration(
                          border: Border.all(color: isEntry ? Colors.greenAccent : Colors.amberAccent, width: 2),
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      Positioned(
                        top: 12,
                        right: 12,
                        child: Row(
                          children: [
                            IconButton(
                              style: IconButton.styleFrom(backgroundColor: Colors.black87),
                              icon: const Icon(Icons.flash_on, color: Colors.amberAccent, size: 20),
                              onPressed: () => _cameraController.toggleTorch(),
                              tooltip: 'Toggle Flashlight',
                            ),
                            const SizedBox(width: 8),
                            IconButton(
                              style: IconButton.styleFrom(backgroundColor: Colors.black87),
                              icon: const Icon(Icons.cameraswitch, color: Colors.white, size: 20),
                              onPressed: () => _cameraController.switchCamera(),
                              tooltip: 'Switch Camera',
                            ),
                          ],
                        ),
                      ),
                      Positioned(
                        top: 12,
                        left: 12,
                        child: ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.black87,
                            foregroundColor: Colors.greenAccent,
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            textStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
                          ),
                          icon: const Icon(Icons.refresh, size: 16),
                          label: const Text('START CAMERA'),
                          onPressed: () async {
                            try {
                              await _cameraController.stop();
                              await _cameraController.start();
                            } catch (e) {
                              debugPrint('Camera restart error: $e');
                            }
                          },
                        ),
                      ),
                      Positioned(
                        bottom: 12,
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                          decoration: BoxDecoration(
                            color: Colors.black87,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            isEntry ? 'ALIGN BARCODE / QR IN BOX' : 'ALIGN BARCODE FOR EXIT',
                            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 11, color: Colors.white),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 20),

            // Manual USN Entry Fallback with Fixed 4MC Prefix
            TextField(
              controller: _usnController,
              style: const TextStyle(fontFamily: 'monospace', fontWeight: FontWeight.bold, fontSize: 16, color: Colors.greenAccent),
              decoration: InputDecoration(
                labelText: 'MANUAL USN ENTRY',
                prefixText: '4MC',
                prefixStyle: const TextStyle(fontFamily: 'monospace', fontWeight: FontWeight.bold, fontSize: 16, color: Colors.amberAccent),
                filled: true,
                fillColor: const Color(0xFF0F172A),
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                suffixIcon: IconButton(
                  icon: const Icon(Icons.arrow_forward, color: Colors.greenAccent),
                  onPressed: () => _handleUsnProcess(_usnController.text),
                ),
              ),
              onSubmitted: (val) => _handleUsnProcess(val),
            ),
          ],
        ),
      ),
    );
  }
}
