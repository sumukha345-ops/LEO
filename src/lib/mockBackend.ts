import { Student, Concert, MovementState, MovementLog, ProcessScanResult, Gate } from '../types';

// In-Memory Mock Store for Offline & Demonstration setup
const INITIAL_CONCERT: Concert = {
  id: 'c1111111-1111-1111-1111-111111111111',
  name: 'NIRVANA 2026 ANNUAL COLLEGE CONCERT',
  venue: 'Main Campus Stadium',
  event_date: '2026-08-20',
  start_time: '2026-08-20T17:00:00Z',
  end_time: '2026-08-20T23:00:00Z',
  max_cycles: 3,
  status: 'ACTIVE',
  created_at: new Date().toISOString(),
};

const MOCK_STUDENTS: Student[] = [];

const MOCK_GATES: Gate[] = [];

class MockService {
  private concert: Concert = INITIAL_CONCERT;
  private students: Student[] = [...MOCK_STUDENTS];
  private gates: Gate[] = [...MOCK_GATES];
  private states: Map<string, MovementState> = new Map();
  private logs: MovementLog[] = [];

  constructor() {
    // Seed initial states
    this.students.forEach(s => {
      this.states.set(s.id, {
        id: `ms_${s.id}`,
        concert_id: this.concert.id,
        student_id: s.id,
        current_status: 'OUTSIDE',
        cycles_completed: 0,
        final_exit: false,
        return_allowed: true,
        updated_at: new Date().toISOString()
      });
    });
  }

  getConcert(): Concert {
    return this.concert;
  }

  getStudents(): Student[] {
    return this.students;
  }

  getGates(): Gate[] {
    return this.gates;
  }

  addStudents(newStudents: Student[]): { added: number; duplicates: number } {
    let added = 0;
    let duplicates = 0;
    
    newStudents.forEach(st => {
      const exists = this.students.some(s => s.usn === st.usn);
      if (exists) {
        duplicates++;
      } else {
        const id = `s_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        const studentRecord: Student = { ...st, id, is_active: true, created_at: new Date().toISOString() };
        this.students.push(studentRecord);
        this.states.set(id, {
          id: `ms_${id}`,
          concert_id: this.concert.id,
          student_id: id,
          current_status: 'OUTSIDE',
          cycles_completed: 0,
          final_exit: false,
          return_allowed: true,
          updated_at: new Date().toISOString()
        });
        added++;
      }
    });

    return { added, duplicates };
  }

  getMovementLogs(): MovementLog[] {
    return [...this.logs].reverse();
  }

  getStates(): Map<string, MovementState> {
    return this.states;
  }

  processMovement(
    identifier: string,
    action: 'ENTRY' | 'EXIT',
    returnIntent: boolean = true,
    gateId?: string,
    clientEventId?: string
  ): ProcessScanResult {
    const cleanId = identifier.trim().toUpperCase();
    const student = this.students.find(s => s.usn.toUpperCase() === cleanId || s.barcode_value === identifier.trim());

    if (!student) {
      return { success: false, code: 'STUDENT_NOT_FOUND', message: 'Student record not found in system database' };
    }

    if (!student.is_active) {
      return { success: false, code: 'STUDENT_INACTIVE', message: 'Student registration is inactive' };
    }

    let state = this.states.get(student.id);
    if (!state) {
      state = {
        id: `ms_${student.id}`,
        concert_id: this.concert.id,
        student_id: student.id,
        current_status: 'OUTSIDE',
        cycles_completed: 0,
        final_exit: false,
        return_allowed: true,
        updated_at: new Date().toISOString()
      };
      this.states.set(student.id, state);
    }

    // STATE MACHINE RULES ENFORCEMENT
    if (action === 'ENTRY') {
      if (state.current_status === 'INSIDE') {
        return { 
          success: false, 
          code: 'ALREADY_INSIDE', 
          message: 'Student is already recorded as INSIDE',
          student: { id: student.id, usn: student.usn, name: student.name, department: student.department, semester: student.semester }
        };
      }
      if (state.final_exit) {
        return { 
          success: false, 
          code: 'FINAL_EXIT_COMPLETED', 
          message: 'Entry Denied: Student has already completed FINAL EXIT',
          student: { id: student.id, usn: student.usn, name: student.name, department: student.department, semester: student.semester }
        };
      }
      if (state.cycles_completed >= this.concert.max_cycles || !state.return_allowed) {
        return { 
          success: false, 
          code: 'MAX_CYCLES_EXCEEDED', 
          message: 'Entry Denied: Maximum 3 return cycles reached',
          student: { id: student.id, usn: student.usn, name: student.name, department: student.department, semester: student.semester }
        };
      }

      state.current_status = 'INSIDE';
      state.last_entry_at = new Date().toISOString();
      state.updated_at = new Date().toISOString();
    } else { // EXIT
      if (state.current_status === 'OUTSIDE') {
        return { 
          success: false, 
          code: 'ALREADY_OUTSIDE', 
          message: 'Exit Denied: Student is already OUTSIDE',
          student: { id: student.id, usn: student.usn, name: student.name, department: student.department, semester: student.semester }
        };
      }

      state.current_status = 'OUTSIDE';
      state.last_exit_at = new Date().toISOString();

      if (returnIntent) {
        state.cycles_completed += 1;
        state.return_allowed = state.cycles_completed < this.concert.max_cycles;
      } else {
        state.final_exit = true;
        state.return_allowed = false;
      }
      state.updated_at = new Date().toISOString();
    }

    const log: MovementLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      concert_id: this.concert.id,
      student_id: student.id,
      usn: student.usn,
      action: action,
      cycle_number: state.cycles_completed,
      return_intent: returnIntent,
      gate_id: gateId,
      scanned_at: new Date().toISOString(),
      sync_status: 'REALTIME',
      client_event_id: clientEventId
    };

    this.logs.push(log);

    return {
      success: true,
      log_id: log.id,
      action: action,
      student: {
        id: student.id,
        usn: student.usn,
        name: student.name,
        department: student.department,
        semester: student.semester
      },
      state: {
        current_status: state.current_status,
        cycles_completed: state.cycles_completed,
        max_cycles: this.concert.max_cycles,
        final_exit: state.final_exit,
        return_allowed: state.return_allowed
      }
    };
  }
}

export const mockBackend = new MockService();
