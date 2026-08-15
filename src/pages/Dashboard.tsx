import React, { useMemo } from 'react';
import { useConcertStore } from '../store/concertStore';
import { supabaseService } from '../lib/supabaseService';
import { 
  Users, 
  UserCheck, 
  LogIn, 
  LogOut, 
  Repeat, 
  UserX, 
  ShieldAlert,
  ArrowUpRight,
  ArrowDownLeft
} from 'lucide-react';

export const Dashboard: React.FC = () => {
  const { concert, students, movementLogs } = useConcertStore();
  const logs = movementLogs.length > 0 ? movementLogs : supabaseService.getMovementLogs();

  const {
    insideCount,
    outsideCount,
    attendedCount,
    finalExitCount,
    totalEntries,
    totalExits
  } = useMemo(() => {
    const statesMap = supabaseService.getStates();
    const usnStatusMap = new Map<string, 'INSIDE' | 'OUTSIDE'>();
    const attendedUsns = new Set<string>();
    const finalExitUsns = new Set<string>();
    const studentsList = supabaseService.getStudents();

    const chronologicalLogs = [...logs].reverse();
    chronologicalLogs.forEach(l => {
      if (!l.usn) return;
      const key = l.usn.toUpperCase();
      if (l.action === 'ENTRY') {
        usnStatusMap.set(key, 'INSIDE');
        attendedUsns.add(key);
      } else if (l.action === 'EXIT') {
        usnStatusMap.set(key, 'OUTSIDE');
        if (l.return_intent === false) finalExitUsns.add(key);
      }
    });

    statesMap.forEach((state) => {
      const student = studentsList.find(s => s.id === state.student_id);
      const key = (student?.usn || state.student_id).toUpperCase();
      if (state.current_status === 'INSIDE' && !usnStatusMap.has(key)) {
        usnStatusMap.set(key, 'INSIDE');
      }
      if (state.last_entry_at) attendedUsns.add(key);
      if (state.final_exit) finalExitUsns.add(key);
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
      attendedCount: attendedUsns.size,
      finalExitCount: finalExitUsns.size,
      totalEntries: logs.filter(l => l.action === 'ENTRY').length,
      totalExits: logs.filter(l => l.action === 'EXIT').length
    };
  }, [logs]);

  const maxCyclesCount = 0;

  const kpis = [
    { label: 'Registered Students', value: students.length, icon: Users, color: 'border-slate-800 text-slate-300' },
    { label: 'Unique Attended', value: attendedCount, icon: UserCheck, color: 'border-emerald-500/30 text-emerald-400 bg-emerald-500/5' },
    { label: 'Currently Inside', value: insideCount, icon: LogIn, color: 'border-cyan-500/30 text-cyan-400 bg-cyan-500/5' },
    { label: 'Currently Outside', value: outsideCount, icon: LogOut, color: 'border-amber-500/30 text-amber-400 bg-amber-500/5' },
    { label: 'Total Entries', value: totalEntries, icon: ArrowDownLeft, color: 'border-blue-500/30 text-blue-400' },
    { label: 'Total Exits', value: totalExits, icon: ArrowUpRight, color: 'border-purple-500/30 text-purple-400' },
    { label: 'At Max Cycles (3/3)', value: maxCyclesCount, icon: Repeat, color: 'border-orange-500/30 text-orange-400' },
    { label: 'Final Exits Completed', value: finalExitCount, icon: UserX, color: 'border-rose-500/30 text-rose-400' },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex items-center space-x-4 bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
        {concert?.logo_url ? (
          <img
            src={concert.logo_url}
            alt="Concert Logo"
            className="w-14 h-14 rounded-xl object-cover border-2 border-cyan-500/40 shadow-lg"
          />
        ) : (
          <div className="w-14 h-14 rounded-xl bg-cyan-500/10 border-2 border-cyan-500/30 flex items-center justify-center text-cyan-400 font-bold text-xl shadow-lg">
            {concert?.name ? concert.name.charAt(0) : 'C'}
          </div>
        )}
        <div>
          <h1 className="text-xl font-bold text-slate-100 uppercase tracking-wide">
            {concert?.name || 'Event Operational Dashboard'}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Venue: <span className="text-slate-200 font-semibold">{concert?.venue || 'Campus Main Grounds'}</span> &bull; Real-time attendance & gate scan metrics
          </p>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div key={idx} className={`p-4 rounded-xl border bg-slate-900/60 ${kpi.color} transition-all`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400 uppercase">{kpi.label}</span>
                <Icon className="w-5 h-5 opacity-80" />
              </div>
              <div className="text-2xl font-bold font-mono mt-3 text-slate-100">{kpi.value}</div>
            </div>
          );
        })}
      </div>

      {/* Main Grid: Live Movement Activity Stream */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
            <h2 className="text-sm font-bold text-slate-200 uppercase tracking-wide">Recent Movement Log Stream</h2>
          </div>
          <span className="text-xs font-mono text-slate-500">{movementLogs.length} Events Logged</span>
        </div>

        {movementLogs.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-slate-800 rounded-lg text-slate-500 text-xs">
            No student movements recorded yet. Connect Flutter Mobile Scanner app to begin scanning.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                  <th className="pb-3 px-2">Time</th>
                  <th className="pb-3 px-2">USN</th>
                  <th className="pb-3 px-2">Action</th>
                  <th className="pb-3 px-2">Cycle</th>
                  <th className="pb-3 px-2">Return Intent</th>
                  <th className="pb-3 px-2 text-right">Sync Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {movementLogs.slice(0, 10).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 px-2 text-slate-400">
                      {new Date(log.scanned_at).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 px-2 font-bold text-cyan-400">{log.usn}</td>
                    <td className="py-2.5 px-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        log.action === 'ENTRY'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                          : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                      }`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-slate-300">
                      {log.cycle_number} / {concert?.max_cycles || 3}
                    </td>
                    <td className="py-2.5 px-2">
                      {log.action === 'EXIT' ? (
                        log.return_intent ? (
                          <span className="text-emerald-400 text-[11px]">YES (WILL RETURN)</span>
                        ) : (
                          <span className="text-rose-400 text-[11px] font-bold">NO (FINAL EXIT)</span>
                        )
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded">
                        {log.sync_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
