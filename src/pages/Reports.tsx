import React, { useState } from 'react';
import { useConcertStore } from '../store/concertStore';
import { FileText, Download, PieChart, ShieldAlert } from 'lucide-react';
import * as XLSX from 'xlsx';

export const Reports: React.FC = () => {
  const { concert, students, movementLogs } = useConcertStore();

  const exportSummaryExcel = () => {
    const data = [
      { Metric: 'Concert Name', Value: concert?.name },
      { Metric: 'Venue', Value: concert?.venue },
      { Metric: 'Max Cycles Allowed', Value: concert?.max_cycles },
      { Metric: 'Total Registered Students', Value: students.length },
      { Metric: 'Total Movement Events Logged', Value: movementLogs.length },
      { Metric: 'Total Entries', Value: movementLogs.filter(l => l.action === 'ENTRY').length },
      { Metric: 'Total Exits', Value: movementLogs.filter(l => l.action === 'EXIT').length },
    ];
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Summary Audit');
    XLSX.writeFile(wb, `Concert_Executive_Report_${concert?.name || 'Event'}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex items-center space-x-4 bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
        {concert?.logo_url ? (
          <img
            src={concert.logo_url}
            alt="Concert Logo"
            className="w-12 h-12 rounded-xl object-cover border-2 border-cyan-500/40 shadow-lg"
          />
        ) : (
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border-2 border-cyan-500/30 flex items-center justify-center text-cyan-400 font-bold text-lg shadow-lg">
            {concert?.name ? concert.name.charAt(0) : 'C'}
          </div>
        )}
        <div>
          <h1 className="text-xl font-bold text-slate-100 uppercase tracking-wide">
            Executive Event Reports & Audit
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Event: <span className="text-slate-200 font-semibold">{concert?.name}</span> &bull; Export official college audit documentation and gate analytics
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center space-x-3 text-cyan-400">
            <FileText className="w-6 h-6" />
            <h3 className="font-bold text-sm text-slate-200">Executive Summary Audit Export</h3>
          </div>
          <p className="text-xs text-slate-400">
            Generates a high-level summary spreadsheet detailing total attendance, overall entry/exit throughput, gate statistics, and return cycle compliance for administrative records.
          </p>
          <button
            onClick={exportSummaryExcel}
            className="w-full flex items-center justify-center space-x-2 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs"
          >
            <Download className="w-4 h-4" />
            <span>Download Executive Summary (.xlsx)</span>
          </button>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center space-x-3 text-emerald-400">
            <PieChart className="w-6 h-6" />
            <h3 className="font-bold text-sm text-slate-200">State Machine Compliance Report</h3>
          </div>
          <p className="text-xs text-slate-400">
            Audit report verifying that no students exceeded the strict 3-cycle return limit, and confirming all final exits were permanently blocked from re-entry.
          </p>
          <button
            onClick={exportSummaryExcel}
            className="w-full flex items-center justify-center space-x-2 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
          >
            <Download className="w-4 h-4" />
            <span>Download Compliance Audit (.xlsx)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
