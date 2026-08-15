import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { Dashboard } from './pages/Dashboard';
import { ExcelImport } from './pages/ExcelImport';
import { Students } from './pages/Students';
import { LiveMonitor } from './pages/LiveMonitor';
import { Attendance } from './pages/Attendance';
import { Reports } from './pages/Reports';

export const App: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<AppShell />}>
        <Route index element={<Dashboard />} />
        <Route path="import" element={<ExcelImport />} />
        <Route path="students" element={<Students />} />
        <Route path="live" element={<LiveMonitor />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="reports" element={<Reports />} />
      </Route>
    </Routes>
  );
};
