import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useConcertStore } from '../store/concertStore';
import { supabaseService } from '../lib/supabaseService';
import { Activity, LogIn, LogOut, ShieldX, UserCheck, RefreshCw, QrCode, ArrowRight, CheckCircle2, AlertCircle, RotateCcw, AlertTriangle } from 'lucide-react';

export const LiveMonitor: React.FC = () => {
  const { concert, movementLogs, fetchInitialData, resetAttendanceCycle } = useConcertStore();
  const [ticker, setTicker] = useState(0);
  const [manualUsn, setManualUsn] = useState('4MC');
  const [scanAction, setScanAction] = useState<'ENTRY' | 'EXIT'>('ENTRY');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleResetCycle = async () => {
    setIsResetting(true);
    try {
      await resetAttendanceCycle();
      setShowResetConfirm(false);
      setFeedback({ type: 'success', message: 'NEW ATTENDANCE CYCLE STARTED ✓ Gate scan history cleared' });
    } catch (e) {
      console.error(e);
    } finally {
      setIsResetting(false);
    }
  };

  // Auto refresh live feed from Supabase every 2 seconds
  useEffect(() => {
    const timer = setInterval(async () => {
      await supabaseService.fetchStates();
      await supabaseService.fetchMovementLogs();
      setTicker(t => t + 1);
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  const handleManualScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let cleanUsn = manualUsn.trim().toUpperCase();
    if (!cleanUsn || cleanUsn === '4MC') return;

    if (!cleanUsn.startsWith('4MC')) {
      cleanUsn = cleanUsn.startsWith('MC') ? `4${cleanUsn}` : `4MC${cleanUsn}`;
    }

    // Reset input field back to 4MC ready for next input
    setManualUsn('4MC');
    inputRef.current?.focus();

    const res = await supabaseService.processMovement(cleanUsn, scanAction, true);
    if (res.success) {
      setFeedback({
        type: 'success',
        message: `${scanAction === 'ENTRY' ? 'ENTRY ALLOWED' : 'EXIT REGISTERED'} ✓ ${res.student?.name || cleanUsn}`
      });
      await supabaseService.fetchMovementLogs();
      setTicker(t => t + 1);
    } else {
      setFeedback({
        type: 'error',
        message: `SCAN DENIED ✕ ${res.message || 'Error processing scan'}`
      });
    }

    setTimeout(() => setFeedback(null), 3000);
  };

  const logs = movementLogs.length > 0 ? movementLogs : supabaseService.getMovementLogs();

  // Memoized KPI Calculation from Scan Stream Logs & Movement State for 60fps rendering
  const { insideCount, outsideCount, uniqueAttendedCount, finalExitsCount } = useMemo(() => {
    const statesMap = supabaseService.getStates();
    const studentsList = supabaseService.getStudents();
    const usnStatusMap = new Map<string, 'INSIDE' | 'OUTSIDE'>();
    const attendedUsns = new Set<string>();
    const finalExitUsns = new Set<string>();

    // Process logs chronologically
    const chronologicalLogs = [...logs].reverse();
    chronologicalLogs.forEach(l => {
      if (!l.usn) return;
      const usnKey = l.usn.toUpperCase();
      if (l.action === 'ENTRY') {
        usnStatusMap.set(usnKey, 'INSIDE');
        attendedUsns.add(usnKey);
      } else if (l.action === 'EXIT') {
        usnStatusMap.set(usnKey, 'OUTSIDE');
        if (l.return_intent === false) {
          finalExitUsns.add(usnKey);
        }
      }
    });

    // Fallback to statesMap for any state entries, correctly mapping student_id to USN
    statesMap.forEach((state) => {
      const student = studentsList.find(s => s.id === state.student_id);
      const usnKey = (student?.usn || state.student_id).toUpperCase();
      if (state.current_status === 'INSIDE' && !usnStatusMap.has(usnKey)) {
        usnStatusMap.set(usnKey, 'INSIDE');
      }
      if (state.last_entry_at) attendedUsns.add(usnKey);
      if (state.final_exit) finalExitUsns.add(usnKey);
    });

    let inside = 0;
    let outside = 0;
    usnStatusMap.forEach((status) => {
      if (status === 'INSIDE') inside++;
      else outside++;
    });

    return {
      insideCount: inside,
      outsideCount: outside,
      uniqueAttendedCount: attendedUsns.size,
      finalExitsCount: finalExitUsns.size
    };
  }, [logs, ticker]);

  return (
    <div className="space-y-6">
      {/* Control Room Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-800 pb-4 gap-3">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-3 h-3 rounded-full bg-emerald-500 animate-ping" />
            <h1 className="text-xl font-bold text-slate-100 uppercase tracking-wider">LIVE CONTROL ROOM MONITOR</h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">Real-time gate processing stream for Event Coordinators</p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowResetConfirm(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/40 text-xs font-bold transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Start New Cycle</span>
          </button>

          <div className="flex items-center space-x-2 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg text-xs font-mono text-amber-400">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>LIVE SYNC ACTIVE</span>
          </div>
        </div>
      </div>

      {/* Confirmation Modal for Resetting Attendance Cycle */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center space-x-3 text-amber-400">
              <AlertTriangle className="w-7 h-7 flex-shrink-0" />
              <h3 className="font-bold text-base text-slate-100 uppercase">Start New Attendance Cycle?</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to clear all recorded gate scan logs and reset student movement states for a fresh concert session?
            </p>
            <p className="text-[11px] text-slate-400 bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-lg font-mono">
              📌 Note: Student registration records will remain intact. Only scan history and current inside/outside states will reset.
            </p>
            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:bg-slate-800"
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={handleResetCycle}
                disabled={isResetting}
                className="px-5 py-2 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/30 disabled:opacity-50"
              >
                {isResetting ? 'RESETTING...' : 'YES, START NEW CYCLE'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Gate Barcode & USN Scanner Entry Bar */}
      <div className="bg-slate-900/90 border border-amber-500/30 p-4 rounded-2xl space-y-3 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-amber-400 font-bold text-xs uppercase tracking-wider">
            <QrCode className="w-4 h-4" />
            <span>GATE CONTROLLER — QUICK MANUAL ENTRY</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setScanAction('ENTRY')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                scanAction === 'ENTRY'
                  ? 'bg-emerald-500 text-slate-950 shadow-md'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              ENTRY MODE
            </button>
            <button
              type="button"
              onClick={() => setScanAction('EXIT')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                scanAction === 'EXIT'
                  ? 'bg-amber-500 text-slate-950 shadow-md'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              EXIT MODE
            </button>
          </div>
        </div>

        <form onSubmit={handleManualScanSubmit} className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            placeholder="Scan USB Barcode or type USN & press Enter..."
            value={manualUsn}
            onChange={(e) => setManualUsn(e.target.value)}
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 font-mono focus:outline-none focus:border-amber-400 placeholder-slate-500"
            autoFocus
          />
          <button
            type="submit"
            className={`px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center space-x-2 transition-all ${
              scanAction === 'ENTRY'
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20'
            }`}
          >
            <span>ADMIT {scanAction}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {feedback && (
          <div className={`p-3 rounded-xl border text-xs font-bold flex items-center space-x-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
              : 'bg-rose-500/10 border-rose-500/40 text-rose-400'
          }`}>
            {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{feedback.message}</span>
          </div>
        )}
      </div>

      {/* Large KPI Display */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
        <div className="bg-slate-900 border border-emerald-500/30 p-5 rounded-2xl">
          <div className="text-xs text-emerald-400 font-bold uppercase flex items-center justify-between">
            <span>CURRENTLY INSIDE</span>
            <LogIn className="w-5 h-5" />
          </div>
          <div className="text-4xl font-extrabold text-slate-100 mt-2">{insideCount}</div>
        </div>

        <div className="bg-slate-900 border border-amber-500/30 p-5 rounded-2xl">
          <div className="text-xs text-amber-400 font-bold uppercase flex items-center justify-between">
            <span>CURRENTLY OUTSIDE</span>
            <LogOut className="w-5 h-5" />
          </div>
          <div className="text-4xl font-extrabold text-slate-100 mt-2">{outsideCount}</div>
        </div>

        <div className="bg-slate-900 border border-cyan-500/30 p-5 rounded-2xl">
          <div className="text-xs text-cyan-400 font-bold uppercase flex items-center justify-between">
            <span>UNIQUE ATTENDED</span>
            <UserCheck className="w-5 h-5" />
          </div>
          <div className="text-4xl font-extrabold text-slate-100 mt-2">{uniqueAttendedCount}</div>
        </div>

        <div className="bg-slate-900 border border-rose-500/30 p-5 rounded-2xl">
          <div className="text-xs text-rose-400 font-bold uppercase flex items-center justify-between">
            <span>FINAL EXITS</span>
            <ShieldX className="w-5 h-5" />
          </div>
          <div className="text-4xl font-extrabold text-slate-100 mt-2">{finalExitsCount}</div>
        </div>
      </div>

      {/* Live Stream Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4">
        <h2 className="text-xs font-bold text-slate-300 uppercase tracking-widest flex items-center space-x-2">
          <Activity className="w-4 h-4 text-cyan-400" />
          <span>REAL-TIME GATE SCAN STREAM</span>
        </h2>

        <div className="space-y-2 font-mono text-xs max-h-[500px] overflow-y-auto pr-1">
          {logs.length === 0 ? (
            <div className="p-12 text-center text-slate-500 border border-dashed border-slate-800 rounded-xl">
              Waiting for incoming scan events from mobile devices...
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                  log.action === 'ENTRY'
                    ? 'bg-emerald-500/5 border-emerald-500/20'
                    : 'bg-amber-500/5 border-amber-500/20'
                }`}
              >
                <div className="flex items-center space-x-4">
                  <span className={`px-2.5 py-1 rounded text-xs font-bold ${
                    log.action === 'ENTRY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                  }`}>
                    {log.action}
                  </span>
                  <div>
                    <div className="font-bold text-slate-100">{log.usn}</div>
                    <div className="text-[10px] text-slate-500">Gate: Main Gate A</div>
                  </div>
                </div>

                <div className="text-right space-y-1">
                  <div className="text-xs text-slate-300">
                    Cycle: <span className="font-bold text-cyan-400">{log.cycle_number} / {concert?.max_cycles || 3}</span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {new Date(log.scanned_at).toLocaleTimeString()}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
