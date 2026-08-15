import { supabase } from './supabase';
import { Student, Concert, MovementState, MovementLog, ProcessScanResult, Gate } from '../types';

class SupabaseService {
  private localConcert: Concert = {
    id: 'c1111111-1111-1111-1111-111111111111',
    name: 'NIRVANA 2026',
    venue: 'Main Campus Stadium',
    event_date: new Date().toISOString().split('T')[0],
    start_time: new Date().toISOString(),
    end_time: new Date().toISOString(),
    max_cycles: 3,
    status: 'ACTIVE',
    created_at: new Date().toISOString(),
  };

  private localStudents: Student[] = [];
  private localGates: Gate[] = [];
  private localStates: Map<string, MovementState> = new Map();
  private localLogs: MovementLog[] = [];

  // 1. Fetch Concert Details
  async fetchConcert(): Promise<Concert> {
    try {
      const { data, error } = await supabase
        .from('concerts')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        this.localConcert = {
          id: data.id,
          name: data.name || 'NIRVANA 2026',
          venue: data.venue || 'Main Campus Stadium',
          event_date: data.event_date || new Date().toISOString().split('T')[0],
          start_time: data.start_time || new Date().toISOString(),
          end_time: data.end_time || new Date().toISOString(),
          max_cycles: data.max_cycles || 3,
          status: data.status || 'ACTIVE',
          logo_url: data.logo_url,
          created_at: data.created_at || new Date().toISOString(),
        };
      } else {
        // Auto-create concert in Supabase if empty
        const { data: created } = await supabase
          .from('concerts')
          .upsert([{
            name: 'NIRVANA 2026',
            venue: 'Main Campus Stadium',
            max_cycles: 3,
            status: 'ACTIVE',
            updated_at: new Date().toISOString()
          }])
          .select()
          .maybeSingle();
        if (created) {
          this.localConcert.id = created.id;
          this.localConcert.name = created.name;
        }
      }
    } catch (e) {
      console.warn('Supabase fetchConcert offline fallback:', e);
    }
    return this.localConcert;
  }

  // Update Concert Name / Logo / Details
  async updateConcertDetails(updates: Partial<Concert>): Promise<Concert> {
    this.localConcert = { ...this.localConcert, ...updates };

    try {
      // 1. Check if an active concert exists in Supabase
      const { data: existing } = await supabase
        .from('concerts')
        .select('id')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const concertId = existing?.id || this.localConcert.id;
      this.localConcert.id = concertId;

      const { data, error } = await supabase
        .from('concerts')
        .upsert([{
          id: concertId,
          name: this.localConcert.name,
          venue: this.localConcert.venue,
          logo_url: this.localConcert.logo_url || null,
          max_cycles: this.localConcert.max_cycles,
          status: this.localConcert.status || 'ACTIVE',
          updated_at: new Date().toISOString()
        }], { onConflict: 'id' })
        .select()
        .single();

      if (error) {
        console.error('Supabase updateConcertDetails error:', error);
      } else if (data) {
        this.localConcert = { ...this.localConcert, ...data };
      }
    } catch (e) {
      console.warn('Supabase updateConcertDetails exception:', e);
    }

    return this.localConcert;
  }

  // 2. Fetch All Registered Students (Unlimited Paged Query)
  async fetchStudents(): Promise<Student[]> {
    try {
      let allStudents: any[] = [];
      let page = 0;
      const pageSize = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from('students')
          .select('*')
          .range(page * pageSize, (page + 1) * pageSize - 1)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Supabase fetchStudents error:', error);
          break;
        }

        if (data && data.length > 0) {
          allStudents = allStudents.concat(data);
          if (data.length < pageSize) {
            hasMore = false;
          } else {
            page++;
          }
        } else {
          hasMore = false;
        }
      }

      if (allStudents.length > 0) {
        this.localStudents = allStudents.map((s: any) => ({
          id: s.id,
          usn: s.usn,
          name: s.name,
          department: s.department || 'GEN',
          semester: s.semester || '1',
          academic_year: s.academic_year,
          stream: s.stream,
          year: s.year,
          email: s.email,
          gender: s.gender,
          sl_no: s.sl_no,
          barcode_value: s.barcode_value || s.usn,
          is_active: s.is_active ?? true,
          created_at: s.created_at || new Date().toISOString()
        }));
      }
    } catch (e) {
      console.warn('Supabase fetchStudents offline fallback:', e);
    }
    return this.localStudents;
  }

  // 3. Fetch All Gates
  async fetchGates(): Promise<Gate[]> {
    try {
      const { data, error } = await supabase
        .from('gates')
        .select('*')
        .order('name');

      if (!error && data && data.length > 0) {
        this.localGates = data.map((g: any) => ({
          id: g.id,
          concert_id: g.concert_id,
          name: g.name,
          location: g.location,
          type: g.type,
          is_active: g.is_active ?? true
        }));
      }
    } catch (e) {
      console.warn('Supabase fetchGates offline fallback:', e);
    }
    return this.localGates;
  }

  // 4. Fetch Movement Logs
  async fetchMovementLogs(): Promise<MovementLog[]> {
    try {
      const { data, error } = await supabase
        .from('movement_logs')
        .select('*')
        .order('scanned_at', { ascending: false })
        .limit(500);

      if (!error && data) {
        this.localLogs = data.map((l: any) => ({
          id: l.id,
          concert_id: l.concert_id,
          student_id: l.student_id,
          usn: l.usn,
          action: l.action,
          cycle_number: l.cycle_number || 0,
          return_intent: l.return_intent ?? true,
          gate_id: l.gate_id,
          scanned_at: l.scanned_at,
          sync_status: l.sync_status || 'REALTIME',
          client_event_id: l.client_event_id
        }));
      }
    } catch (e) {
      console.warn('Supabase fetchLogs offline fallback:', e);
    }
    return this.localLogs;
  }

  // 5. Fetch Movement States Map (Unlimited Paged Query)
  async fetchStates(): Promise<Map<string, MovementState>> {
    try {
      let allStates: any[] = [];
      let page = 0;
      const pageSize = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from('movement_state')
          .select('*')
          .range(page * pageSize, (page + 1) * pageSize - 1);

        if (error || !data || data.length === 0) {
          hasMore = false;
        } else {
          allStates = allStates.concat(data);
          if (data.length < pageSize) {
            hasMore = false;
          } else {
            page++;
          }
        }
      }

      if (allStates.length > 0) {
        this.localStates.clear();
        allStates.forEach((s: any) => {
          this.localStates.set(s.student_id, {
            id: s.id,
            concert_id: s.concert_id,
            student_id: s.student_id,
            current_status: s.current_status || 'OUTSIDE',
            cycles_completed: s.cycles_completed || 0,
            final_exit: s.final_exit ?? false,
            return_allowed: s.return_allowed ?? true,
            last_entry_at: s.last_entry_at,
            last_exit_at: s.last_exit_at,
            updated_at: s.updated_at || new Date().toISOString()
          });
        });
      }
    } catch (e) {
      console.warn('Supabase fetchStates offline fallback:', e);
    }
    return this.localStates;
  }

  // 6. Import/Add Students to Supabase Database
  async addStudents(newStudents: Student[]): Promise<{ added: number; duplicates: number }> {
    let added = 0;
    let duplicates = 0;

    const formatted = newStudents.map(st => ({
      usn: st.usn.trim().toUpperCase(),
      name: st.name?.trim() || st.usn.trim().toUpperCase(),
      department: st.department?.trim() || 'GENERAL',
      semester: st.semester?.trim() || '1',
      academic_year: st.academic_year?.trim() || null,
      stream: st.stream?.trim() || null,
      year: st.year?.trim() || null,
      email: st.email?.trim() || null,
      gender: st.gender?.trim() || null,
      sl_no: st.sl_no?.trim() || null,
      barcode_value: st.usn.trim().toUpperCase(),
      is_active: true
    }));

    // Process in batches of 100
    const batchSize = 100;
    for (let i = 0; i < formatted.length; i += batchSize) {
      const batch = formatted.slice(i, i + batchSize);
      try {
        const { data, error } = await supabase
          .from('students')
          .upsert(batch, { onConflict: 'usn' })
          .select();

        if (error) {
          console.error('Supabase addStudents batch error:', error);
          // Retry item by item if batch fails
          for (const item of batch) {
            const { data: itemData, error: itemErr } = await supabase
              .from('students')
              .upsert([item], { onConflict: 'usn' })
              .select();
            if (!itemErr && itemData && itemData.length > 0) {
              added++;
            } else {
              console.error('Individual insert error for USN:', item.usn, itemErr);
            }
          }
        } else if (data) {
          added += data.length;
        }
      } catch (e) {
        console.error('Supabase batch exception:', e);
      }
    }

    // Refresh memory cache from Supabase database
    await this.fetchStudents();

    duplicates = Math.max(0, newStudents.length - added);
    return { added, duplicates };
  }

  // Admin Operation 1: Reset Attendance Cycle (Clears Movement Logs & Reset States)
  async resetAttendanceCycle(): Promise<boolean> {
    try {
      await supabase.from('movement_logs').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('movement_state').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      this.localLogs = [];
      this.localStates.clear();
      return true;
    } catch (e) {
      console.error('Error resetting attendance cycle:', e);
      return false;
    }
  }

  // Admin Operation 2: Drop Entire Student List (Clears Students, Movement Logs & States)
  async dropStudentList(): Promise<boolean> {
    try {
      await supabase.from('movement_logs').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('movement_state').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('students').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      this.localStudents = [];
      this.localLogs = [];
      this.localStates.clear();
      return true;
    } catch (e) {
      console.error('Error dropping student list:', e);
      return false;
    }
  }

  // Synchronous Accessors for Instant UI State
  getConcert(): Concert {
    return this.localConcert;
  }

  getStudents(): Student[] {
    return this.localStudents;
  }

  getGates(): Gate[] {
    return this.localGates;
  }

  getMovementLogs(): MovementLog[] {
    return [...this.localLogs].reverse();
  }

  getStates(): Map<string, MovementState> {
    return this.localStates;
  }

  // Process Entry/Exit Scan
  async processMovement(
    identifier: string,
    action: 'ENTRY' | 'EXIT',
    returnIntent: boolean = true,
    gateId?: string,
    clientEventId?: string
  ): Promise<ProcessScanResult> {
    let cleanId = identifier.trim().toUpperCase();
    // Strip AIM / GS1 symbology prefixes like }C1, ]C1, }C, ~C1, etc.
    cleanId = cleanId.replace(/^[}\]~][A-Z0-9]{1,3}/, '');
    cleanId = cleanId.replace(/^[^A-Z0-9]+/, '');
    cleanId = cleanId.replace(/[^A-Z0-9]+$/, '');

    // Enforce 4MC prefix on cleanId if not present
    if (cleanId && !cleanId.startsWith('4MC')) {
      if (cleanId.startsWith('MC')) {
        cleanId = `4${cleanId}`;
      } else {
        cleanId = `4MC${cleanId}`;
      }
    }

    const student = this.localStudents.find(
      s => s.usn.toUpperCase() === cleanId || 
           s.barcode_value === identifier.trim() || 
           s.usn.toUpperCase().includes(cleanId) ||
           cleanId.includes(s.usn.toUpperCase())
    );

    if (!student) {
      return { success: false, code: 'STUDENT_NOT_FOUND', message: 'Student record not found in database' };
    }

    if (!student.is_active) {
      return { success: false, code: 'STUDENT_INACTIVE', message: 'Student registration is inactive' };
    }

    let state = this.localStates.get(student.id);
    if (!state) {
      state = {
        id: `ms_${student.id}`,
        concert_id: this.localConcert.id,
        student_id: student.id,
        current_status: 'OUTSIDE',
        cycles_completed: 0,
        final_exit: false,
        return_allowed: true,
        updated_at: new Date().toISOString()
      };
      this.localStates.set(student.id, state);
    }

    // STATE MACHINE RULES ENFORCEMENT
    if (action === 'ENTRY') {
      if (state.current_status === 'INSIDE') {
        return { 
          success: false, 
          code: 'ALREADY_INSIDE', 
          message: 'Entry Denied: Student is already INSIDE',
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
      if (state.cycles_completed >= this.localConcert.max_cycles || !state.return_allowed) {
        return { 
          success: false, 
          code: 'MAX_CYCLES_EXCEEDED', 
          message: 'Entry Denied: Maximum return cycles reached',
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
        state.return_allowed = state.cycles_completed < this.localConcert.max_cycles;
      } else {
        state.final_exit = true;
        state.return_allowed = false;
      }
      state.updated_at = new Date().toISOString();
    }

    const log: MovementLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      concert_id: this.localConcert.id,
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

    this.localLogs.push(log);

    // Sync to Supabase in background
    try {
      await supabase.from('movement_logs').insert([{
        concert_id: log.concert_id,
        student_id: log.student_id,
        usn: log.usn,
        action: log.action,
        cycle_number: log.cycle_number,
        return_intent: log.return_intent,
        gate_id: log.gate_id,
        scanned_at: log.scanned_at,
        sync_status: 'REALTIME',
        client_event_id: log.client_event_id
      }]);

      await supabase.from('movement_state').upsert([{
        concert_id: state.concert_id,
        student_id: state.student_id,
        current_status: state.current_status,
        cycles_completed: state.cycles_completed,
        final_exit: state.final_exit,
        return_allowed: state.return_allowed,
        last_entry_at: state.last_entry_at,
        last_exit_at: state.last_exit_at,
        updated_at: state.updated_at
      }], { onConflict: 'student_id' });
    } catch (e) {
      console.warn('Supabase processMovement background sync exception:', e);
    }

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
        max_cycles: this.localConcert.max_cycles,
        final_exit: state.final_exit,
        return_allowed: state.return_allowed
      }
    };
  }
}

export const supabaseService = new SupabaseService();
