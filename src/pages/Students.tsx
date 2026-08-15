import React, { useState, useMemo } from 'react';
import { useConcertStore } from '../store/concertStore';
import { supabaseService } from '../lib/supabaseService';
import { Search, UserCheck, ShieldAlert, History, Activity, Calendar, Trash2, AlertTriangle } from 'lucide-react';

export const Students: React.FC = () => {
  const { students, concert, movementLogs, dropStudentList } = useConcertStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUsn, setSelectedUsn] = useState<string | null>(null);
  const [displayLimit, setDisplayLimit] = useState(100);
  const [showDropConfirm, setShowDropConfirm] = useState(false);
  const [isDropping, setIsDropping] = useState(false);

  const handleDropStudents = async () => {
    setIsDropping(true);
    try {
      await dropStudentList();
      setShowDropConfirm(false);
      setSelectedUsn(null);
    } catch (e) {
      console.error(e);
    } finally {
      setIsDropping(false);
    }
  };

  const filteredStudents = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return students;
    return students.filter(s => 
      (s.usn || '').toLowerCase().includes(term) ||
      (s.name || '').toLowerCase().includes(term) ||
      (s.department || '').toLowerCase().includes(term) ||
      (s.email || '').toLowerCase().includes(term)
    );
  }, [students, searchTerm]);

  const visibleStudents = useMemo(() => {
    return filteredStudents.slice(0, displayLimit);
  }, [filteredStudents, displayLimit]);

  const statesMap = supabaseService.getStates();
  const selectedStudent = students.find(s => s.usn === selectedUsn);
  const selectedState = selectedStudent ? statesMap.get(selectedStudent.id) : null;
  const studentLogs = selectedStudent ? movementLogs.filter(l => l.usn === selectedStudent.usn) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-100 uppercase tracking-wide">Student Directory & Movement State</h1>
          <p className="text-xs text-slate-400 mt-1">Search, inspect eligibility, movement state and complete scan timeline</p>
        </div>
        <div className="flex items-center space-x-3">
          <div className="text-xs font-mono bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg text-slate-300">
            Total Registered: <span className="text-amber-400 font-bold">{students.length}</span>
          </div>
          {students.length > 0 && (
            <button
              onClick={() => setShowDropConfirm(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/40 text-xs font-bold transition-all"
            >
              <Trash2 className="w-4 h-4" />
              <span>Drop Student List</span>
            </button>
          )}
        </div>
      </div>

      {/* Confirmation Modal for Drop Student List */}
      {showDropConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-rose-500/40 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center space-x-3 text-rose-400">
              <AlertTriangle className="w-7 h-7 flex-shrink-0" />
              <h3 className="font-bold text-base text-slate-100 uppercase">Confirm Drop Student List?</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete all <strong className="text-rose-400">{students.length} student records</strong> and all movement scan history from Supabase?
            </p>
            <p className="text-[11px] text-slate-400 bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-lg font-mono">
              ⚠️ This action CANNOT be undone. You will need to upload a fresh Excel sheet afterwards.
            </p>
            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setShowDropConfirm(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:bg-slate-800"
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={handleDropStudents}
                disabled={isDropping}
                className="px-5 py-2 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/30 disabled:opacity-50"
              >
                {isDropping ? 'DROPPING...' : 'YES, DROP ALL STUDENTS'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search Input Bar */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
        <input
          type="text"
          placeholder="Search by USN, Student Name, or Department..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setDisplayLimit(100);
          }}
          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono"
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm('')}
            className="absolute right-3.5 top-2.5 text-xs text-slate-400 hover:text-slate-200"
          >
            Clear ✕
          </button>
        )}
      </div>

      {/* Main Grid: Student Table vs Student Detail Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Table Column */}
        <div className={`bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden ${selectedUsn ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono min-w-[600px]">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="py-3 px-4">USN</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Dept</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Cycles</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {visibleStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 font-mono text-xs">
                    No matching students found for "{searchTerm}"
                  </td>
                </tr>
              ) : (
                visibleStudents.map((s) => {
                  const state = statesMap.get(s.id);
                  const isInside = state?.current_status === 'INSIDE';
                  const isFinal = state?.final_exit;
                  const isMax = (state?.cycles_completed || 0) >= (concert?.max_cycles || 3);

                  return (
                    <tr key={s.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-bold text-cyan-400">{s.usn}</td>
                      <td className="py-3 px-4 text-slate-200">{s.name}</td>
                      <td className="py-3 px-4 text-slate-400">{s.department} (Sem {s.semester})</td>
                      <td className="py-3 px-4">
                        {isFinal ? (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-rose-500/20 text-rose-400 border border-rose-500/40 font-bold">
                            FINAL EXIT
                          </span>
                        ) : isInside ? (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-bold">
                            ● INSIDE
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-400 font-bold">
                            OUTSIDE
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        <span className={isMax ? 'text-orange-400 font-bold' : ''}>
                          {state?.cycles_completed || 0} / {concert?.max_cycles || 3}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => setSelectedUsn(s.usn)}
                          className="px-2.5 py-1 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/20 text-[10px] font-bold"
                        >
                          Inspect Timeline
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>

          {filteredStudents.length > visibleStudents.length && (
            <div className="p-3 text-center border-t border-slate-800 bg-slate-950/40">
              <button
                onClick={() => setDisplayLimit(prev => prev + 100)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 text-xs font-mono font-bold"
              >
                Showing {visibleStudents.length} of {filteredStudents.length} Students — Click to Load Next 100
              </button>
            </div>
          )}
        </div>

        {/* Selected Student Detail Timeline Drawer */}
        {selectedStudent && selectedState && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-sm text-slate-100">{selectedStudent.name}</h3>
                <span className="text-xs font-mono text-cyan-400">{selectedStudent.usn}</span>
              </div>
              <button
                onClick={() => setSelectedUsn(null)}
                className="text-xs text-slate-500 hover:text-slate-300"
              >
                Close ✕
              </button>
            </div>

            {/* Current State Indicator Box */}
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400">Current Status:</span>
                <span className={`font-bold ${selectedState.current_status === 'INSIDE' ? 'text-emerald-400' : 'text-slate-300'}`}>
                  {selectedState.current_status}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Cycles Completed:</span>
                <span className="text-cyan-400 font-bold">{selectedState.cycles_completed} / {concert?.max_cycles || 3}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Final Exit Executed:</span>
                <span className={selectedState.final_exit ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                  {selectedState.final_exit ? 'YES (BLOCKED)' : 'NO'}
                </span>
              </div>
            </div>

            {/* Timeline */}
            <div>
              <h4 className="text-xs font-bold uppercase text-slate-400 mb-3 flex items-center space-x-1">
                <History className="w-3.5 h-3.5" />
                <span>Movement History ({studentLogs.length})</span>
              </h4>

              {studentLogs.length === 0 ? (
                <div className="text-xs text-slate-500 text-center py-4 border border-dashed border-slate-800 rounded">
                  No movements recorded for student.
                </div>
              ) : (
                <div className="space-y-2 font-mono text-xs max-h-60 overflow-y-auto pr-1">
                  {studentLogs.map((log) => (
                    <div key={log.id} className="p-2.5 rounded bg-slate-950 border border-slate-800 flex justify-between items-center">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                            log.action === 'ENTRY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                          }`}>
                            {log.action}
                          </span>
                          <span className="text-[10px] text-slate-400">Cycle #{log.cycle_number}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 mt-1">
                          {new Date(log.scanned_at).toLocaleTimeString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
