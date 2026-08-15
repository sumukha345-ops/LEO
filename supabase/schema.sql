-- ==================================================================
-- COLLEGE CONCERT ACCESS, ATTENDANCE & MOVEMENT MANAGEMENT SYSTEM
-- PostgreSQL / Supabase Core Database Schema
-- ==================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. TABLE: students
CREATE TABLE IF NOT EXISTS students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usn TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    academic_year TEXT,
    stream TEXT,
    department TEXT,
    semester TEXT,
    year TEXT,
    email TEXT,
    gender TEXT,
    sl_no TEXT,
    barcode_value TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Idempotent column additions for existing installations
ALTER TABLE students ADD COLUMN IF NOT EXISTS academic_year TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS stream TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS year TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS gender TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS sl_no TEXT;

-- Indexes for ultra-fast student resolution
CREATE INDEX IF NOT EXISTS idx_students_usn ON students(usn);
CREATE INDEX IF NOT EXISTS idx_students_barcode ON students(barcode_value);

-- 2. TABLE: concerts
CREATE TABLE IF NOT EXISTS concerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    venue TEXT,
    logo_url TEXT,
    event_date DATE,
    start_time TIMESTAMPTZ,
    end_time TIMESTAMPTZ,
    max_cycles INTEGER DEFAULT 3,
    status TEXT CHECK (status IN ('DRAFT', 'UPCOMING', 'ACTIVE', 'CLOSED', 'ARCHIVED')) DEFAULT 'DRAFT',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE concerts ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- 3. TABLE: concert_students (Eligibility Mapping)
CREATE TABLE IF NOT EXISTS concert_students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    concert_id UUID NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    is_eligible BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_concert_student UNIQUE (concert_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_concert_students_concert ON concert_students(concert_id);
CREATE INDEX IF NOT EXISTS idx_concert_students_student ON concert_students(student_id);

-- 4. TABLE: movement_state (Current State Machine Track)
CREATE TABLE IF NOT EXISTS movement_state (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    concert_id UUID NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    current_status TEXT CHECK (current_status IN ('INSIDE', 'OUTSIDE')) DEFAULT 'OUTSIDE',
    cycles_completed INTEGER DEFAULT 0,
    final_exit BOOLEAN DEFAULT FALSE,
    return_allowed BOOLEAN DEFAULT TRUE,
    last_entry_at TIMESTAMPTZ,
    last_exit_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_movement_state UNIQUE (concert_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_movement_state_concert_student ON movement_state(concert_id, student_id);

-- 5. TABLE: gates
CREATE TABLE IF NOT EXISTS gates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    concert_id UUID NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    location TEXT,
    type TEXT CHECK (type IN ('ENTRY', 'EXIT', 'BOTH')) DEFAULT 'BOTH',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. TABLE: scanner_devices
CREATE TABLE IF NOT EXISTS scanner_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_name TEXT NOT NULL,
    device_identifier TEXT UNIQUE NOT NULL,
    gate_id UUID REFERENCES gates(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE,
    last_sync_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scanner_devices_ident ON scanner_devices(device_identifier);

-- 7. TABLE: movement_logs (Auditable Log of Every Event)
CREATE TABLE IF NOT EXISTS movement_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    concert_id UUID NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    usn TEXT NOT NULL,
    action TEXT CHECK (action IN ('ENTRY', 'EXIT')) NOT NULL,
    cycle_number INTEGER NOT NULL DEFAULT 0,
    return_intent BOOLEAN DEFAULT TRUE,
    gate_id UUID REFERENCES gates(id) ON DELETE SET NULL,
    scanner_device_id UUID REFERENCES scanner_devices(id) ON DELETE SET NULL,
    operator_id UUID,
    scanned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sync_status TEXT CHECK (sync_status IN ('REALTIME', 'SYNCED_OFFLINE')) DEFAULT 'REALTIME',
    client_event_id TEXT UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_movement_logs_concert ON movement_logs(concert_id);
CREATE INDEX IF NOT EXISTS idx_movement_logs_student ON movement_logs(student_id);
CREATE INDEX IF NOT EXISTS idx_movement_logs_usn ON movement_logs(usn);
CREATE INDEX IF NOT EXISTS idx_movement_logs_scanned_at ON movement_logs(scanned_at);

-- 8. TABLE: audit_logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================================================================
-- DERIVED REPORT VIEWS
-- ==================================================================

-- A. Unique Attendance View (Exactly 1 record per student who entered)
CREATE OR REPLACE VIEW unique_attendance_view AS
SELECT DISTINCT ON (ms.concert_id, s.id)
    ms.concert_id,
    s.id AS student_id,
    s.usn,
    s.name,
    s.department,
    s.semester,
    ms.last_entry_at AS first_entry,
    ms.last_entry_at AS last_entry,
    (SELECT COUNT(*) FROM movement_logs ml WHERE ml.concert_id = ms.concert_id AND ml.student_id = s.id AND ml.action = 'ENTRY') AS total_entries,
    (SELECT COUNT(*) FROM movement_logs ml WHERE ml.concert_id = ms.concert_id AND ml.student_id = s.id AND ml.action = 'EXIT') AS total_exits,
    ms.cycles_completed,
    ms.current_status,
    ms.final_exit,
    TRUE AS attended
FROM movement_state ms
JOIN students s ON ms.student_id = s.id
WHERE (SELECT COUNT(*) FROM movement_logs ml WHERE ml.concert_id = ms.concert_id AND ml.student_id = s.id AND ml.action = 'ENTRY') > 0;

-- B. Never Attended View (Eligible students with zero successful entries)
CREATE OR REPLACE VIEW never_attended_view AS
SELECT 
    cs.concert_id,
    s.id AS student_id,
    s.usn,
    s.name,
    s.department,
    s.semester
FROM concert_students cs
JOIN students s ON cs.student_id = s.id
LEFT JOIN movement_state ms ON ms.concert_id = cs.concert_id AND ms.student_id = s.id
WHERE cs.is_eligible = TRUE 
  AND (ms.id IS NULL OR (SELECT COUNT(*) FROM movement_logs ml WHERE ml.concert_id = cs.concert_id AND ml.student_id = s.id AND ml.action = 'ENTRY') = 0);

-- ==================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES TO FIX HTTP 401 UNAUTHORIZED
-- ==================================================================

-- 1. Enable RLS & Policy for students
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Anon Access Students" ON students;
CREATE POLICY "Public Anon Access Students" ON students FOR ALL TO public USING (true) WITH CHECK (true);

-- 2. Enable RLS & Policy for concerts
ALTER TABLE concerts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Anon Access Concerts" ON concerts;
CREATE POLICY "Public Anon Access Concerts" ON concerts FOR ALL TO public USING (true) WITH CHECK (true);

-- 3. Enable RLS & Policy for gates
ALTER TABLE gates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Anon Access Gates" ON gates;
CREATE POLICY "Public Anon Access Gates" ON gates FOR ALL TO public USING (true) WITH CHECK (true);

-- 4. Enable RLS & Policy for movement_state
ALTER TABLE movement_state ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Anon Access Movement State" ON movement_state;
CREATE POLICY "Public Anon Access Movement State" ON movement_state FOR ALL TO public USING (true) WITH CHECK (true);

-- 5. Enable RLS & Policy for movement_logs
ALTER TABLE movement_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Anon Access Movement Logs" ON movement_logs;
CREATE POLICY "Public Anon Access Movement Logs" ON movement_logs FOR ALL TO public USING (true) WITH CHECK (true);

