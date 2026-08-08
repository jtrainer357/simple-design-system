-- Migration 300: Appointment Enhancements for Scheduling Production
-- Agent GAMMA - Scheduling System
-- Created: 2026-02-09

-- ============================================
-- APPOINTMENT STATUS EXPANSION
-- ============================================

-- First, let's expand the status enum to support the full state machine
ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_status_check;
ALTER TABLE appointments ADD CONSTRAINT appointments_status_check
  CHECK (status IN ('Scheduled', 'Confirmed', 'Checked-In', 'In Session', 'Completed', 'No-Show', 'Cancelled'));

-- ============================================
-- NEW APPOINTMENT COLUMNS
-- ============================================

-- Appointment type (with CPT code mappings)
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS appointment_type TEXT DEFAULT 'individual_therapy';

-- Format: in-person vs telehealth
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS format TEXT DEFAULT 'in_person'
  CHECK (format IN ('in_person', 'telehealth'));

-- Room/location for in-person visits
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS room TEXT;

-- Recurring appointment tracking
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS recurring_group_id UUID;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS recurring_pattern TEXT
  CHECK (recurring_pattern IS NULL OR recurring_pattern IN ('weekly', 'biweekly', 'monthly'));

-- Cancellation details
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS cancelled_reason TEXT
  CHECK (cancelled_reason IS NULL OR cancelled_reason IN ('patient', 'provider', 'other'));
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

-- Provider assignment (for multi-provider practices)
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS provider_id UUID;

-- ============================================
-- APPOINTMENT REMINDERS TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS appointment_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES practices(id) ON DELETE CASCADE,
  appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,

  -- Reminder configuration
  reminder_type TEXT NOT NULL CHECK (reminder_type IN ('24h', '2h', 'custom')),
  scheduled_at TIMESTAMPTZ NOT NULL,

  -- Delivery tracking
  sent_at TIMESTAMPTZ,
  channel TEXT DEFAULT 'email' CHECK (channel IN ('email', 'sms', 'push')),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'cancelled')),

  -- Error tracking
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- APPOINTMENT STATUS HISTORY (AUDIT LOG)
-- ============================================

CREATE TABLE IF NOT EXISTS appointment_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  practice_id UUID NOT NULL REFERENCES practices(id) ON DELETE CASCADE,
  appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,

  -- Status change details
  previous_status TEXT,
  new_status TEXT NOT NULL,
  changed_by TEXT,
  change_reason TEXT,

  -- Timestamp
  changed_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES FOR PERFORMANCE
-- ============================================

-- Reminders indexes
CREATE INDEX IF NOT EXISTS idx_reminders_appointment ON appointment_reminders(appointment_id);
CREATE INDEX IF NOT EXISTS idx_reminders_scheduled ON appointment_reminders(scheduled_at)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_reminders_practice ON appointment_reminders(practice_id);

-- Status history indexes
CREATE INDEX IF NOT EXISTS idx_status_history_appointment ON appointment_status_history(appointment_id);
CREATE INDEX IF NOT EXISTS idx_status_history_practice ON appointment_status_history(practice_id);
CREATE INDEX IF NOT EXISTS idx_status_history_changed_at ON appointment_status_history(changed_at);

-- Recurring appointments index
CREATE INDEX IF NOT EXISTS idx_appointments_recurring ON appointments(recurring_group_id)
  WHERE recurring_group_id IS NOT NULL;

-- Appointment type and format indexes
CREATE INDEX IF NOT EXISTS idx_appointments_type ON appointments(appointment_type);
CREATE INDEX IF NOT EXISTS idx_appointments_format ON appointments(format);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

ALTER TABLE appointment_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_status_history ENABLE ROW LEVEL SECURITY;

-- Demo policies (allow all for hackathon)
CREATE POLICY "demo_reminders_all" ON appointment_reminders
  FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "demo_status_history_all" ON appointment_status_history
  FOR ALL USING (true) WITH CHECK (true);

-- ============================================
-- TRIGGER FOR STATUS CHANGE LOGGING
-- ============================================

CREATE OR REPLACE FUNCTION log_appointment_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO appointment_status_history (
      practice_id,
      appointment_id,
      previous_status,
      new_status,
      changed_at
    ) VALUES (
      NEW.practice_id,
      NEW.id,
      OLD.status,
      NEW.status,
      NOW()
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing trigger if exists
DROP TRIGGER IF EXISTS appointment_status_audit ON appointments;

-- Create trigger
CREATE TRIGGER appointment_status_audit
  AFTER UPDATE ON appointments
  FOR EACH ROW
  EXECUTE FUNCTION log_appointment_status_change();

-- ============================================
-- UPDATED_AT TRIGGER FOR NEW TABLES
-- ============================================

CREATE TRIGGER update_reminders_updated_at
  BEFORE UPDATE ON appointment_reminders
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
