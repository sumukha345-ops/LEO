import React, { useState } from 'react';
import { useConcertStore } from '../store/concertStore';
import { supabaseService } from '../lib/supabaseService';
import { Download, FileCheck, UserX, History, Search } from 'lucide-react';
import * as XLSX from 'xlsx';

export const Attendance: React.FC = () => {
  const { students, movementLogs, concert } = useConcertStore();
  const [tab, setTab] = useState<'UNIQUE' | 'NEVER' | 'LOGS'>('UNIQUE');
  const [search, setSearch] = useState('');

  const statesMap = supabaseService.getStates();

  // 1. UNIQUE ATTENDED COMPUTATION (Crucial Rule: Exactly 1 row per student who entered)
  const uniqueAttendedList: Array<{
    usn: string;
    name: string;
    department: string;
    semester: string;
    first_entry: string;
    last_entry: string;
    total_entries: number;
    total_exits: number;
    cycles_completed: number;
    current_status: string;
    final_exit: boolean;
  }> = [];

  students.forEach((student) => {
    const studentLogs = movementLogs.filter(l => l.usn === student.usn);
    const entries = studentLogs.filter(l => l.action === 'ENTRY');
    const exits = studentLogs.filter(l => l.action === 'EXIT');

    if (entries.length > 0) {
      const state = statesMap.get(student.id);
      uniqueAttendedList.push({
        usn: student.usn,
        name: student.name,
        department: student.department,
        semester: student.semester,
        first_entry: entries[entries.length - 1]?.scanned_at || new Date().toISOString(),
        last_entry: entries[0]?.scanned_at || new Date().toISOString(),
        total_entries: entries.length,
        total_exits: exits.length,
        cycles_completed: state?.cycles_completed || 0,
        current_status: state?.current_status || 'OUTSIDE',
        final_exit: state?.final_exit || false,
      });
    }
  });

  // 2. NEVER ATTENDED LIST COMPUTATION
  const neverAttendedList = students.filter((student) => {
    const entries = movementLogs.filter(l => l.usn === student.usn && l.action === 'ENTRY');
    return entries.length === 0;
  });

  // Export handlers
  const exportUniqueAttendanceExcel = () => {
    const ws = XLSX.utils.json_to_sheet(uniqueAttendedList);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Unique Attendance');
    XLSX.writeFile(wb, `Unique_Attendance_${concert?.name || 'Concert'}.xlsx`);
  };

  const exportNeverAttendedExcel = () => {
    const data = neverAttendedList.map(s => ({
      USN: s.usn,
      Name: s.name,
      Department: s.department,
      Semester: s.semester
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Never Attended');
    XLSX.writeFile(wb, `Never_Attended_${concert?.name || 'Concert'}.xlsx`);
  };

  const exportMovementLogsExcel = () => {
    const data = movementLogs.map(l => ({
      Timestamp: new Date(l.scanned_at).toLocaleString(),
      USN: l.usn,
      Action: l.action,
      Cycle: `${l.cycle_number}/${concert?.max_cycles || 3}`,
      ReturnIntent: l.action === 'EXIT' ? (l.return_intent ? 'YES' : 'NO (FINAL EXIT)') : 'N/A',
      SyncStatus: l.sync_status
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Movement Logs');
    XLSX.writeFile(wb, `Full_Movement_Logs_${concert?.name || 'Concert'}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100 uppercase tracking-wide">Concert Attendance & Reports</h1>
          <p className="text-xs text-slate-400 mt-1">Deduplicated unique student attendance and un-truncated movement logs</p>
        </div>
        <div className="flex items-center space-x-2">
          {tab === 'UNIQUE' && (
            <button onClick={exportUniqueAttendanceExcel} className="flex items-center space-x-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs">
              <Download className="w-4 h-4" />
              <span>Export Unique Attendance (.xlsx)</span>
            </button>
          )}
          {tab === 'NEVER' && (
            <button onClick={exportNeverAttendedExcel} className="flex items-center space-x-2 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-xs">
              <Download className="w-4 h-4" />
              <span>Export Never Attended (.xlsx)</span>
            </button>
          )}
          {tab === 'LOGS' && (
            <button onClick={exportMovementLogsExcel} className="flex items-center space-x-2 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs">
              <Download className="w-4 h-4" />
              <span>Export Movement Logs (.xlsx)</span>
            </button>
          )}
        </div>
      </div>

      {/* Mode Switch Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setTab('UNIQUE')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
            tab === 'UNIQUE' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'text-slate-400 hover:bg-slate-900'
          }`}
        >
          <FileCheck className="w-4 h-4" />
          <span>UNIQUE ATTENDANCE ({uniqueAttendedList.length})</span>
        </button>

        <button
          onClick={() => setTab('NEVER')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
            tab === 'NEVER' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40' : 'text-slate-400 hover:bg-slate-900'
          }`}
        >
          <UserX className="w-4 h-4" />
          <span>NEVER ATTENDED LIST ({neverAttendedList.length})</span>
        </button>

        <button
          onClick={() => setTab('LOGS')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
            tab === 'LOGS' ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40' : 'text-slate-400 hover:bg-slate-900'
          }`}
        >
          <History className="w-4 h-4" />
          <span>COMPLETE MOVEMENT AUDIT LOG ({movementLogs.length})</span>
        </button>
      </div>

      {/* Explanatory Rule Box */}
      <div className="bg-slate-900/60 p-3 rounded-lg border border-slate-800 text-xs text-slate-400 font-mono">
        {tab === 'UNIQUE' && '📌 CRITICAL RULE: Attendance counts each student exactly once regardless of how many entries or exits occurred.'}
        {tab === 'NEVER' && '📌 NEVER ATTENDED: Registered eligible students who have ZERO entry scans.'}
        {tab === 'LOGS' && '📌 AUDIT TRAIL: Complete un-truncated log of every legitimate entry and exit event.'}
      </div>

      {/* Table Content */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-x-auto">
        {tab === 'UNIQUE' && (
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="py-3 px-4">USN</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Dept</th>
                <th className="py-3 px-4">First Entry</th>
                <th className="py-3 px-4">Total Entries</th>
                <th className="py-3 px-4">Total Exits</th>
                <th className="py-3 px-4">Completed Cycles</th>
                <th className="py-3 px-4 text-right">Attended</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {uniqueAttendedList.map((row) => (
                <tr key={row.usn} className="hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-bold text-cyan-400">{row.usn}</td>
                  <td className="py-3 px-4 text-slate-200">{row.name}</td>
                  <td className="py-3 px-4 text-slate-400">{row.department}</td>
                  <td className="py-3 px-4 text-slate-400">{new Date(row.first_entry).toLocaleTimeString()}</td>
                  <td className="py-3 px-4 text-emerald-400 font-bold">{row.total_entries}</td>
                  <td className="py-3 px-4 text-amber-400 font-bold">{row.total_exits}</td>
                  <td className="py-3 px-4 text-slate-300">{row.cycles_completed} / {concert?.max_cycles || 3}</td>
                  <td className="py-3 px-4 text-right">
                    <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">
                      ✓ CONFIRMED
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'NEVER' && (
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="py-3 px-4">USN</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Semester</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {neverAttendedList.map((s) => (
                <tr key={s.usn} className="hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-bold text-rose-400">{s.usn}</td>
                  <td className="py-3 px-4 text-slate-200">{s.name}</td>
                  <td className="py-3 px-4 text-slate-400">{s.department}</td>
                  <td className="py-3 px-4 text-slate-400">Sem {s.semester}</td>
                  <td className="py-3 px-4 text-right">
                    <span className="px-2 py-0.5 rounded text-[10px] bg-rose-500/10 text-rose-400 border border-rose-500/30 font-bold">
                      NEVER ATTENDED
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'LOGS' && (
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">USN</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Cycle</th>
                <th className="py-3 px-4">Return Intention</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {movementLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-800/30">
                  <td className="py-3 px-4 text-slate-400">{new Date(log.scanned_at).toLocaleTimeString()}</td>
                  <td className="py-3 px-4 font-bold text-cyan-400">{log.usn}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      log.action === 'ENTRY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                    }`}>
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-300">{log.cycle_number} / {concert?.max_cycles || 3}</td>
                  <td className="py-3 px-4">
                    {log.action === 'EXIT' ? (
                      log.return_intent ? <span className="text-emerald-400">YES</span> : <span className="text-rose-400 font-bold">NO (FINAL)</span>
                    ) : '—'}
                  </td>
                  <td className="py-3 px-4 text-right text-slate-400">{log.sync_status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
