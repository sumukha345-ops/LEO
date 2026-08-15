-- ==================================================================
-- COLLEGE CONCERT ACCESS SYSTEM - BUSINESS LOGIC & STATE MACHINE
-- Stored procedure for atomic, concurrent movement state verification
-- ==================================================================

CREATE OR REPLACE FUNCTION process_movement_event(
    p_concert_id UUID,
    p_student_identifier TEXT, -- Can be USN or barcode_value
    p_action TEXT,              -- 'ENTRY' or 'EXIT'
    p_return_intent BOOLEAN DEFAULT TRUE, -- Only relevant for EXIT
    p_gate_id UUID DEFAULT NULL,
    p_scanner_device_id UUID DEFAULT NULL,
    p_operator_id UUID DEFAULT NULL,
    p_client_event_id TEXT DEFAULT NULL,
    p_scanned_at TIMESTAMPTZ DEFAULT NOW()
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_student_id UUID;
    v_usn TEXT;
    v_student_name TEXT;
    v_dept TEXT;
    v_sem TEXT;
    v_is_active BOOLEAN;
    v_is_eligible BOOLEAN;
    v_concert_status TEXT;
    v_max_cycles INTEGER;
    
    v_current_status TEXT;
    v_cycles_completed INTEGER;
    v_final_exit BOOLEAN;
    v_return_allowed BOOLEAN;
    
    v_new_cycles INTEGER;
    v_new_status TEXT;
    v_new_final_exit BOOLEAN;
    v_new_return_allowed BOOLEAN;
    v_log_id UUID;
BEGIN
    -- 1. Idempotency Check: Check if client_event_id was already processed
    IF p_client_event_id IS NOT NULL THEN
        SELECT id INTO v_log_id FROM movement_logs WHERE client_event_id = p_client_event_id;
        IF v_log_id IS NOT NULL THEN
            RETURN jsonb_build_object(
                'success', true,
                'idempotent', true,
                'message', 'Event already processed'
            );
        END IF;
    END IF;

    -- 2. Validate Concert
    SELECT status, max_cycles INTO v_concert_status, v_max_cycles
    FROM concerts WHERE id = p_concert_id;

    IF v_concert_status IS NULL THEN
        RETURN jsonb_build_object('success', false, 'code', 'CONCERT_NOT_FOUND', 'message', 'Concert not found');
    END IF;

    IF v_concert_status != 'ACTIVE' THEN
        RETURN jsonb_build_object('success', false, 'code', 'CONCERT_NOT_ACTIVE', 'message', 'Concert is currently closed or not active');
    END IF;

    -- 3. Resolve Student by USN or Barcode Value
    SELECT id, usn, name, department, semester, is_active 
    INTO v_student_id, v_usn, v_student_name, v_dept, v_sem, v_is_active
    FROM students 
    WHERE usn = UPPER(TRIM(p_student_identifier)) OR barcode_value = TRIM(p_student_identifier)
    LIMIT 1;

    IF v_student_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'code', 'STUDENT_NOT_FOUND', 'message', 'Student record not found');
    END IF;

    IF v_is_active = FALSE THEN
        RETURN jsonb_build_object('success', false, 'code', 'STUDENT_INACTIVE', 'message', 'Student account is disabled');
    END IF;

    -- 4. Check Concert Eligibility
    SELECT is_eligible INTO v_is_eligible
    FROM concert_students
    WHERE concert_id = p_concert_id AND student_id = v_student_id;

    IF v_is_eligible IS NULL OR v_is_eligible = FALSE THEN
        RETURN jsonb_build_object('success', false, 'code', 'STUDENT_NOT_ELIGIBLE', 'message', 'Student is not registered or eligible for this concert');
    END IF;

    -- 5. Lock and retrieve current movement state (Atomic concurrency guard)
    SELECT current_status, cycles_completed, final_exit, return_allowed
    INTO v_current_status, v_cycles_completed, v_final_exit, v_return_allowed
    FROM movement_state
    WHERE concert_id = p_concert_id AND student_id = v_student_id
    FOR UPDATE;

    -- Initialize state if first time seeing student in this concert
    IF v_current_status IS NULL THEN
        INSERT INTO movement_state (concert_id, student_id, current_status, cycles_completed, final_exit, return_allowed)
        VALUES (p_concert_id, v_student_id, 'OUTSIDE', 0, FALSE, TRUE)
        RETURNING current_status, cycles_completed, final_exit, return_allowed
        INTO v_current_status, v_cycles_completed, v_final_exit, v_return_allowed;
    END IF;

    -- 6. Apply State Machine Rules
    IF p_action = 'ENTRY' THEN
        -- Validation Checks for Entry
        IF v_current_status = 'INSIDE' THEN
            RETURN jsonb_build_object('success', false, 'code', 'ALREADY_INSIDE', 'message', 'Student is already inside the concert');
        END IF;

        IF v_final_exit = TRUE THEN
            RETURN jsonb_build_object('success', false, 'code', 'FINAL_EXIT_COMPLETED', 'message', 'Entry denied: Student completed final exit');
        END IF;

        IF v_cycles_completed >= v_max_cycles OR v_return_allowed = FALSE THEN
            RETURN jsonb_build_object('success', false, 'code', 'MAX_CYCLES_EXCEEDED', 'message', 'Entry denied: Maximum 3 return cycles reached');
        END IF;

        -- Apply Entry State Transition
        v_new_status := 'INSIDE';
        v_new_cycles := v_cycles_completed;
        v_new_final_exit := FALSE;
        v_new_return_allowed := v_return_allowed;

        UPDATE movement_state
        SET current_status = v_new_status,
            last_entry_at = COALESCE(p_scanned_at, NOW()),
            updated_at = NOW()
        WHERE concert_id = p_concert_id AND student_id = v_student_id;

    ELSIF p_action = 'EXIT' THEN
        -- Validation Checks for Exit
        IF v_current_status = 'OUTSIDE' THEN
            RETURN jsonb_build_object('success', false, 'code', 'ALREADY_OUTSIDE', 'message', 'Student is currently outside');
        END IF;

        v_new_status := 'OUTSIDE';

        IF p_return_intent = TRUE THEN
            v_new_cycles := v_cycles_completed + 1;
            v_new_final_exit := FALSE;
            -- If student reaches max cycles, disallow future re-entry
            v_new_return_allowed := (v_new_cycles < v_max_cycles);
        ELSE
            -- Final Exit selected
            v_new_cycles := v_cycles_completed;
            v_new_final_exit := TRUE;
            v_new_return_allowed := FALSE;
        END IF;

        UPDATE movement_state
        SET current_status = v_new_status,
            cycles_completed = v_new_cycles,
            final_exit = v_new_final_exit,
            return_allowed = v_new_return_allowed,
            last_exit_at = COALESCE(p_scanned_at, NOW()),
            updated_at = NOW()
        WHERE concert_id = p_concert_id AND student_id = v_student_id;

    ELSE
        RETURN jsonb_build_object('success', false, 'code', 'INVALID_ACTION', 'message', 'Invalid movement action specified');
    END IF;

    -- 7. Record Auditable Movement Log
    INSERT INTO movement_logs (
        concert_id, student_id, usn, action, cycle_number, return_intent, 
        gate_id, scanner_device_id, operator_id, scanned_at, client_event_id
    ) VALUES (
        p_concert_id, v_student_id, v_usn, p_action, v_new_cycles, p_return_intent,
        p_gate_id, p_scanner_device_id, p_operator_id, COALESCE(p_scanned_at, NOW()), p_client_event_id
    ) RETURNING id INTO v_log_id;

    -- 8. Return Detailed State Output
    RETURN jsonb_build_object(
        'success', true,
        'log_id', v_log_id,
        'action', p_action,
        'student', jsonb_build_object(
            'id', v_student_id,
            'usn', v_usn,
            'name', v_student_name,
            'department', v_dept,
            'semester', v_sem
        ),
        'state', jsonb_build_object(
            'current_status', v_new_status,
            'cycles_completed', v_new_cycles,
            'max_cycles', v_max_cycles,
            'final_exit', v_new_final_exit,
            'return_allowed', v_new_return_allowed
        )
    );
END;
$$;
