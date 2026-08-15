import { create } from 'zustand';
import { Concert, Student, MovementLog, ProcessScanResult, Gate } from '../types';
import { supabaseService } from '../lib/supabaseService';
import { supabase } from '../lib/supabase';

interface OfflineEvent {
  client_event_id: string;
  usn: string;
  action: 'ENTRY' | 'EXIT';
  return_intent: boolean;
  timestamp: string;
}

// Play web audio chime for scan event
const playScanChime = (isSuccess: boolean = true) => {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.value = isSuccess ? 880 : 330;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch (e) {
    // Ignore audio autoplay restrictions
  }
};

interface ConcertState {
  concert: Concert | null;
  students: Student[];
  gates: Gate[];
  selectedGateId: string | null;
  movementLogs: MovementLog[];
  isOnline: boolean;
  offlineQueue: OfflineEvent[];
  latestScanNotification: { usn: string; action: string; message: string; timestamp: number } | null;
  
  // Actions
  fetchInitialData: () => Promise<void>;
  setSelectedGate: (gateId: string) => void;
  processMovement: (usn: string, action: 'ENTRY' | 'EXIT', returnIntent?: boolean) => Promise<ProcessScanResult>;
  importStudents: (students: Student[]) => Promise<{ added: number; duplicates: number }>;
  updateConcert: (updates: Partial<Concert>) => Promise<void>;
  toggleOnlineStatus: () => void;
  syncOfflineQueue: () => void;
  clearNotification: () => void;
  resetAttendanceCycle: () => Promise<boolean>;
  dropStudentList: () => Promise<boolean>;
}

export const useConcertStore = create<ConcertState>((set, get) => ({
  concert: null,
  students: [],
  gates: [],
  selectedGateId: null,
  movementLogs: [],
  isOnline: navigator.onLine,
  offlineQueue: [],
  latestScanNotification: null,

  clearNotification: () => set({ latestScanNotification: null }),

  fetchInitialData: async () => {
    const concert = await supabaseService.fetchConcert();
    const students = await supabaseService.fetchStudents();
    const gates = await supabaseService.fetchGates();
    const movementLogs = await supabaseService.fetchMovementLogs();
    await supabaseService.fetchStates();
    
    set({
      concert,
      students,
      gates,
      selectedGateId: gates[0]?.id || null,
      movementLogs
    });

    // Realtime channel listener for live scanner updates from phone apps
    try {
      const channelName = 'movement_logs_realtime';
      const existingChannel = supabase.getChannels().find(ch => ch.topic === `realtime:${channelName}`);
      if (existingChannel) {
        supabase.removeChannel(existingChannel);
      }

      supabase
        .channel(channelName)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'movement_logs' }, async (payload: any) => {
          const freshLogs = await supabaseService.fetchMovementLogs();
          await supabaseService.fetchStates();

          const newLog = payload.new;
          playScanChime(true);

          set({
            movementLogs: freshLogs,
            latestScanNotification: {
              usn: newLog?.usn || 'UNKNOWN',
              action: newLog?.action || 'SCAN',
              message: `Live Scan: ${newLog?.action || 'SCAN'} registered for USN ${newLog?.usn || ''}`,
              timestamp: Date.now()
            }
          });
        })
        .subscribe();
    } catch (e) {
      console.warn('Realtime subscription failed:', e);
    }
  },

  setSelectedGate: (gateId: string) => {
    set({ selectedGateId: gateId });
  },

  processMovement: async (usn: string, action: 'ENTRY' | 'EXIT', returnIntent: boolean = true) => {
    const { isOnline, selectedGateId, offlineQueue } = get();

    if (!isOnline) {
      const clientEventId = `off_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
      const offlineItem: OfflineEvent = {
        client_event_id: clientEventId,
        usn,
        action,
        return_intent: returnIntent,
        timestamp: new Date().toISOString()
      };
      
      set({ offlineQueue: [...offlineQueue, offlineItem] });
      const res = await supabaseService.processMovement(usn, action, returnIntent, selectedGateId || undefined, clientEventId);
      set({ movementLogs: supabaseService.getMovementLogs() });
      return {
        ...res,
        message: `${res.message || 'Scanned'} (OFFLINE MODE - Saved Locally)`
      };
    }

    const res = await supabaseService.processMovement(usn, action, returnIntent, selectedGateId || undefined);
    set({ movementLogs: supabaseService.getMovementLogs() });
    return res;
  },

  importStudents: async (newStudents: Student[]) => {
    const result = await supabaseService.addStudents(newStudents);
    set({ students: supabaseService.getStudents() });
    return result;
  },

  updateConcert: async (updates: Partial<Concert>) => {
    const updated = await supabaseService.updateConcertDetails(updates);
    set({ concert: updated });
  },

  toggleOnlineStatus: () => {
    const nextStatus = !get().isOnline;
    set({ isOnline: nextStatus });
    if (nextStatus) {
      get().syncOfflineQueue();
    }
  },

  syncOfflineQueue: () => {
    const { offlineQueue } = get();
    if (offlineQueue.length === 0) return;

    set({ offlineQueue: [] });
    set({ movementLogs: supabaseService.getMovementLogs() });
  },

  resetAttendanceCycle: async () => {
    const ok = await supabaseService.resetAttendanceCycle();
    if (ok) {
      set({ movementLogs: [] });
    }
    return ok;
  },

  dropStudentList: async () => {
    const ok = await supabaseService.dropStudentList();
    if (ok) {
      set({ students: [], movementLogs: [] });
    }
    return ok;
  }
}));
