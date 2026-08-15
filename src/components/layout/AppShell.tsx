import React, { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Users, 
  FileSpreadsheet, 
  Activity, 
  ClipboardList, 
  FileText, 
  Wifi, 
  WifiOff, 
  QrCode,
  ShieldCheck,
  Edit3,
  X,
  Upload,
  Menu,
  Image as ImageIcon
} from 'lucide-react';
import { useConcertStore } from '../../store/concertStore';

export const AppShell: React.FC = () => {
  const { 
    concert, 
    isOnline, 
    offlineQueue, 
    fetchInitialData, 
    toggleOnlineStatus, 
    updateConcert,
    latestScanNotification,
    clearNotification
  } = useConcertStore();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [eventName, setEventName] = useState('');
  const [venueName, setVenueName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [maxCycles, setMaxCycles] = useState(3);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  useEffect(() => {
    if (concert) {
      setEventName(concert.name || '');
      setVenueName(concert.venue || '');
      setLogoUrl(concert.logo_url || '');
      setMaxCycles(concert.max_cycles || 3);
    }
  }, [concert]);

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      if (evt.target?.result) {
        setLogoUrl(String(evt.target.result));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveConcertSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await updateConcert({
        name: eventName.trim(),
        venue: venueName.trim(),
        logo_url: logoUrl.trim(),
        max_cycles: Number(maxCycles)
      });
      setIsEditModalOpen(false);
    } catch (err) {
      console.error('Failed to update event settings:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard, path: '/' },
    { label: 'Live Monitor', icon: Activity, path: '/live' },
    { label: 'Students', icon: Users, path: '/students' },
    { label: 'Excel Import', icon: FileSpreadsheet, path: '/import' },
    { label: 'Attendance', icon: ClipboardList, path: '/attendance' },
    { label: 'Reports', icon: FileText, path: '/reports' },
  ];

  const SidebarContent = (
    <div className="flex flex-col h-full justify-between select-none">
      <div>
        {/* Header Brand */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <img 
              src="/assets/logo.png" 
              alt="LEO Logo" 
              className="w-10 h-10 rounded-lg object-contain bg-slate-950 p-1 border border-amber-500/40 shadow-md"
            />
            <div>
              <h1 className="font-bold text-sm text-slate-100 tracking-wide uppercase">CONCERT GATE</h1>
              <p className="text-[10px] text-amber-400 font-mono">LION PORTAL • 2026</p>
            </div>
          </div>
          {isMobileMenuOpen && (
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="md:hidden text-slate-400 hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Active Concert Status Pill */}
        <div className="p-4 border-b border-slate-800/60 bg-slate-950/40">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">ACTIVE EVENT</span>
            <button
              onClick={() => {
                setIsEditModalOpen(true);
                setIsMobileMenuOpen(false);
              }}
              className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center space-x-1 underline font-semibold"
            >
              <Edit3 className="w-3 h-3" />
              <span>Edit Event</span>
            </button>
          </div>
          
          <div className="flex items-center space-x-3 mt-2">
            {concert?.logo_url ? (
              <img
                src={concert.logo_url}
                alt="Concert Logo"
                className="w-9 h-9 rounded-lg object-cover border border-cyan-500/40 shadow-sm"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 font-bold text-xs">
                {concert?.name ? concert.name.charAt(0) : 'C'}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-slate-100 truncate">{concert?.name || 'ANNUAL COLLEGE CONCERT'}</div>
              <div className="text-[10px] text-slate-400 truncate font-mono">{concert?.venue || 'Campus Stadium'}</div>
            </div>
          </div>

          <div className="flex items-center justify-between mt-2 text-[11px]">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              ● ACTIVE
            </span>
            <span className="text-slate-400 font-mono">Max Cycles: {concert?.max_cycles || 3}</span>
          </div>
        </div>

        {/* Nav Links */}
        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setIsMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30 shadow-sm font-bold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Footer / Mobile Scanner Launcher & Network Indicator */}
      <div className="p-4 border-t border-slate-800 space-y-3">
        <button
          onClick={toggleOnlineStatus}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-mono transition-all ${
            isOnline
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-400 animate-pulse'
          }`}
        >
          <div className="flex items-center space-x-2">
            {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            <span>{isOnline ? 'ONLINE' : 'OFFLINE MODE'}</span>
          </div>
          {offlineQueue.length > 0 && (
            <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/20 font-bold">
              {offlineQueue.length} SYNC
            </span>
          )}
        </button>

        <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 text-[11px] text-slate-400 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <QrCode className="w-4 h-4 text-cyan-400" />
            <span>Flutter App Connected</span>
          </div>
          <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 bg-slate-900/80 border-r border-slate-800 flex-col justify-between">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div 
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[80vw] bg-slate-900 border-r border-slate-800 h-full z-10">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden bg-slate-950 min-w-0">
        {/* Top Header */}
        <header className="h-14 border-b border-slate-800 bg-slate-900/50 px-4 md:px-6 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="md:hidden text-slate-300 hover:text-white p-1 rounded-lg hover:bg-slate-800"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="flex items-center space-x-2 min-w-0">
              <span className="text-xs font-semibold uppercase text-slate-400 hidden sm:inline">VENUE:</span>
              <span className="text-xs font-bold text-slate-200 truncate">{concert?.venue || 'Handball Court'}</span>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-right">
              <div className="text-xs font-semibold text-slate-200">Event Coordinator</div>
              <div className="text-[10px] text-slate-500 font-mono hidden sm:block">coordinator@college.edu</div>
            </div>
          </div>
        </header>

        {/* Viewport Outlet */}
        <div className="flex-1 overflow-y-auto p-6 relative">
          {/* Live Scan Notification Pop-up Banner */}
          {latestScanNotification && (
            <div className="fixed top-4 right-6 z-50 bg-emerald-500 text-slate-950 px-4 py-3 rounded-xl shadow-2xl border border-emerald-300 font-mono text-xs flex items-center space-x-3 animate-bounce">
              <span className="w-3 h-3 rounded-full bg-slate-950 animate-ping" />
              <div>
                <div className="font-bold uppercase tracking-wider">{latestScanNotification.action} REGISTERED ✓</div>
                <div className="text-[11px] font-semibold">{latestScanNotification.message}</div>
              </div>
              <button
                onClick={clearNotification}
                className="ml-3 px-1.5 py-0.5 rounded bg-slate-950/20 text-slate-950 font-bold hover:bg-slate-950/40 text-xs"
              >
                ✕
              </button>
            </div>
          )}

          <Outlet />
        </div>
      </main>

      {/* Admin Event Settings Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center space-x-2 text-cyan-400">
                <Edit3 className="w-5 h-5" />
                <h2 className="font-bold text-lg text-slate-100 uppercase tracking-wide">Admin Event Settings</h2>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-400 hover:text-slate-200 p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveConcertSettings} className="space-y-4">
              {/* Event Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Concert / Event Name
                </label>
                <input
                  type="text"
                  required
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  placeholder="e.g. NIRVANA ANNUAL FEST 2026"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-500 font-medium"
                />
              </div>

              {/* Venue Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Venue / Location
                </label>
                <input
                  type="text"
                  required
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  placeholder="e.g. Main Campus Open Air Theatre"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {/* Concert Logo Input & Image Preview */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Concert Logo (URL or Upload Image File)
                </label>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder="Paste Image URL or Upload File below..."
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500 font-mono"
                    />
                    <label className="bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 px-3 py-2 rounded-lg text-xs font-semibold flex items-center space-x-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {logoUrl && (
                    <div className="flex items-center space-x-3 p-2 bg-slate-950 border border-slate-800 rounded-lg">
                      <img
                        src={logoUrl}
                        alt="Logo Preview"
                        className="w-12 h-12 rounded border border-cyan-500/40 object-cover"
                      />
                      <div className="flex-1 text-[11px] text-slate-400 truncate font-mono">
                        Logo active & ready to display
                      </div>
                      <button
                        type="button"
                        onClick={() => setLogoUrl('')}
                        className="text-xs text-rose-400 hover:underline px-2"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Max Cycles */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Maximum Re-Entry Cycles Allowed Per Student
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={maxCycles}
                  onChange={(e) => setMaxCycles(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-500 font-mono"
                />
              </div>

              <div className="pt-3 flex justify-end space-x-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-lg text-xs font-bold bg-cyan-500 text-slate-950 hover:bg-cyan-400 font-semibold"
                >
                  {isSaving ? 'Saving...' : 'Save & Reflect Everywhere'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
