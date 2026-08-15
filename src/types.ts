export interface Student {
  id: string;
  usn: string;
  name: string;
  department: string;
  semester: string;
  academic_year?: string;
  stream?: string;
  year?: string;
  email?: string;
  gender?: string;
  sl_no?: string;
  barcode_value?: string;
  is_active: boolean;
  created_at: string;
}

export type ConcertStatus = 'DRAFT' | 'UPCOMING' | 'ACTIVE' | 'CLOSED' | 'ARCHIVED';

export interface Concert {
  id: string;
  name: string;
  venue: string;
  event_date: string;
  start_time: string;
  end_time: string;
  max_cycles: number;
  status: ConcertStatus;
  logo_url?: string;
  created_at: string;
}

export interface MovementState {
  id: string;
  concert_id: string;
  student_id: string;
  current_status: 'INSIDE' | 'OUTSIDE';
  cycles_completed: number;
  final_exit: boolean;
  return_allowed: boolean;
  last_entry_at?: string;
  last_exit_at?: string;
  updated_at: string;
}

export interface MovementLog {
  id: string;
  concert_id: string;
  student_id: string;
  usn: string;
  action: 'ENTRY' | 'EXIT';
  cycle_number: number;
  return_intent: boolean;
  gate_id?: string;
  scanner_device_id?: string;
  scanned_at: string;
  sync_status: 'REALTIME' | 'SYNCED_OFFLINE';
  client_event_id?: string;
}

export interface Gate {
  id: string;
  concert_id: string;
  name: string;
  location: string;
  type: 'ENTRY' | 'EXIT' | 'BOTH';
  is_active: boolean;
}

export interface UniqueAttendanceItem {
  concert_id: string;
  student_id: string;
  usn: string;
  name: string;
  department: string;
  semester: string;
  first_entry: string;
  last_entry: string;
  total_entries: number;
  total_exits: number;
  cycles_completed: number;
  current_status: 'INSIDE' | 'OUTSIDE';
  final_exit: boolean;
  attended: boolean;
}

export interface ProcessScanResult {
  success: boolean;
  code?: string;
  message?: string;
  idempotent?: boolean;
  log_id?: string;
  action?: 'ENTRY' | 'EXIT';
  student?: {
    id: string;
    usn: string;
    name: string;
    department: string;
    semester: string;
  };
  state?: {
    current_status: 'INSIDE' | 'OUTSIDE';
    cycles_completed: number;
    max_cycles: number;
    final_exit: boolean;
    return_allowed: boolean;
  };
}
