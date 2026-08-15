import React, { useState } from 'react';
import { useConcertStore } from '../store/concertStore';
import { Student } from '../types';
import { Upload, FileCheck, AlertTriangle, CheckCircle2, Download } from 'lucide-react';
import * as XLSX from 'xlsx';

export const ExcelImport: React.FC = () => {
  const { importStudents } = useConcertStore();
  
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [parsedData, setParsedData] = useState<any[]>([]);
  const [validRows, setValidRows] = useState<Student[]>([]);
  const [invalidRows, setInvalidRows] = useState<{ row: number; usn?: string; name?: string; reason: string }[]>([]);
  const [duplicateUsns, setDuplicateUsns] = useState<string[]>([]);
  const [importSummary, setImportSummary] = useState<{ added: number; duplicates: number } | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const rawJson: any[] = XLSX.utils.sheet_to_json(ws);

        setParsedData(rawJson);
        validateExcelData(rawJson);
        setStep(2);
      } catch (err) {
        alert('Failed to parse Excel file. Make sure it is a valid .xlsx or .xls document.');
      }
    };
    reader.readAsBinaryString(file);
  };

  const validateExcelData = (rows: any[]) => {
    const valid: Student[] = [];
    const invalid: { row: number; usn?: string; name?: string; reason: string }[] = [];
    const seenUsns = new Set<string>();
    const dupes: string[] = [];

    rows.forEach((row, idx) => {
      const rowNum = idx + 2; // Accounting for 1-indexed Excel header
      
      const usn = row['USN'] || row['usn'] || row['Usn'];
      const name = row['STUDENT NAME'] || row['Student Name'] || row['NAME'] || row['Name'] || row['name'];
      const dept = row['DEPARTMENT'] || row['Department'] || row['DEPT'] || row['dept'] || row['Branch'] || 'GEN';
      const sem = row['YEAR'] || row['Year'] || row['SEMESTER'] || row['Semester'] || row['SEM'] || row['sem'] || '1';
      const academicYear = row['ACADEMIC YEAR'] || row['Academic Year'] || row['academic_year'];
      const stream = row['STREAM'] || row['Stream'] || row['stream'];
      const email = row['EMAIL'] || row['Email'] || row['email'];
      const gender = row['GENDER'] || row['Gender'] || row['gender'];
      const slNo = row['SL.NO'] || row['SL NO'] || row['Sl.No'] || row['sl_no'];

      if (!usn || String(usn).trim() === '') {
        invalid.push({ row: rowNum, reason: 'Missing USN' });
        return;
      }
      if (!name || String(name).trim() === '') {
        invalid.push({ row: rowNum, usn: String(usn), reason: 'Missing Student Name' });
        return;
      }

      const cleanUsn = String(usn).trim().toUpperCase();
      if (seenUsns.has(cleanUsn)) {
        dupes.push(cleanUsn);
        invalid.push({ row: rowNum, usn: cleanUsn, name: String(name), reason: 'Duplicate USN in file' });
        return;
      }

      seenUsns.add(cleanUsn);

      valid.push({
        id: '',
        usn: cleanUsn,
        name: String(name).trim(),
        department: String(dept).trim().toUpperCase(),
        semester: String(sem).trim(),
        academic_year: academicYear ? String(academicYear).trim() : undefined,
        stream: stream ? String(stream).trim() : undefined,
        year: String(sem).trim(),
        email: email ? String(email).trim() : undefined,
        gender: gender ? String(gender).trim() : undefined,
        sl_no: slNo ? String(slNo).trim() : undefined,
        barcode_value: cleanUsn,
        is_active: true,
        created_at: new Date().toISOString()
      });
    });

    setValidRows(valid);
    setInvalidRows(invalid);
    setDuplicateUsns(dupes);
  };

  const [isUploading, setIsUploading] = useState(false);

  const executeImport = async () => {
    if (validRows.length === 0) return;
    setIsUploading(true);
    try {
      const res = await importStudents(validRows);
      setImportSummary(res);
      setStep(3);
    } catch (err) {
      console.error('Execute import error:', err);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-100 uppercase tracking-wide">Excel Student Import Wizard</h1>
        <p className="text-xs text-slate-400 mt-1">Upload student dataset to register concert eligibility</p>
      </div>

      {/* Progress Wizard Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-800 pb-4 space-y-2 sm:space-y-0">
        {[
          { num: 1, label: 'Upload File' },
          { num: 2, label: 'Validate & Review' },
          { num: 3, label: 'Import Complete' }
        ].map((s) => (
          <div key={s.num} className={`flex items-center space-x-2 ${step >= s.num ? 'text-cyan-400 font-bold' : 'text-slate-500'}`}>
            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono border ${
              step >= s.num ? 'border-cyan-400 bg-cyan-500/10' : 'border-slate-700 bg-slate-900'
            }`}>
              {s.num}
            </span>
            <span className="text-xs uppercase">{s.label}</span>
          </div>
        ))}
      </div>

      {/* Step 1: Upload */}
      {step === 1 && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto">
            <Upload className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-200">Select Excel File (.xlsx / .xls)</h3>
            <p className="text-xs text-slate-400 mt-1">File must contain columns: <span className="font-mono text-cyan-400">USN, Name, Department, Semester</span></p>
          </div>
          <input
            type="file"
            accept=".xlsx, .xls"
            onChange={handleFileUpload}
            className="hidden"
            id="excel-upload-input"
          />
          <label
            htmlFor="excel-upload-input"
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer transition-all shadow-lg shadow-cyan-500/20"
          >
            <Upload className="w-4 h-4" />
            <span>Choose Excel File</span>
          </label>
        </div>
      )}

      {/* Step 2: Validation */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-900 p-4 rounded-xl border border-slate-800">
              <div className="text-xs text-slate-400">TOTAL ROWS PARSED</div>
              <div className="text-2xl font-bold font-mono text-slate-100 mt-1">{parsedData.length}</div>
            </div>
            <div className="bg-emerald-500/10 p-4 rounded-xl border border-emerald-500/30">
              <div className="text-xs text-emerald-400 font-bold">VALID ROWS</div>
              <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">{validRows.length}</div>
            </div>
            <div className="bg-rose-500/10 p-4 rounded-xl border border-rose-500/30">
              <div className="text-xs text-rose-400 font-bold">INVALID / DUPLICATES</div>
              <div className="text-2xl font-bold font-mono text-rose-400 mt-1">{invalidRows.length}</div>
            </div>
          </div>

          {/* Invalid Rows Report */}
          {invalidRows.length > 0 && (
            <div className="bg-slate-900 border border-rose-500/30 rounded-xl p-4 space-y-2">
              <div className="flex items-center space-x-2 text-rose-400 font-bold text-xs uppercase">
                <AlertTriangle className="w-4 h-4" />
                <span>Validation Error Report ({invalidRows.length} Issues)</span>
              </div>
              <div className="max-h-40 overflow-y-auto font-mono text-xs text-slate-300 space-y-1">
                {invalidRows.map((err, i) => (
                  <div key={i} className="flex items-center justify-between bg-slate-950 p-2 rounded">
                    <span>Row #{err.row}: {err.usn || 'N/A'} - {err.name || 'N/A'}</span>
                    <span className="text-rose-400 font-semibold">{err.reason}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-between items-center pt-4">
            <button
              onClick={() => setStep(1)}
              className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold"
            >
              Upload Different File
            </button>
            <button
              onClick={executeImport}
              disabled={validRows.length === 0 || isUploading}
              className="px-6 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs disabled:opacity-50 flex items-center space-x-2"
            >
              {isUploading ? (
                <span>Uploading to Supabase Database...</span>
              ) : (
                <span>Confirm & Import {validRows.length} Valid Records</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Success Result */}
      {step === 3 && importSummary && (
        <div className="bg-slate-900 border border-emerald-500/30 rounded-xl p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-100">Student Import Completed Successfully</h3>
            <p className="text-xs text-slate-400 mt-1">Database updated with newly registered students</p>
          </div>

          <div className="inline-flex space-x-6 font-mono text-xs bg-slate-950 p-4 rounded-xl border border-slate-800">
            <div>
              <span className="text-slate-400">Newly Added: </span>
              <span className="text-emerald-400 font-bold">{importSummary.added}</span>
            </div>
            <div>
              <span className="text-slate-400">System Duplicates Skipped: </span>
              <span className="text-amber-400 font-bold">{importSummary.duplicates}</span>
            </div>
          </div>

          <div>
            <button
              onClick={() => setStep(1)}
              className="px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-bold text-xs"
            >
              Done / Import Another File
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
