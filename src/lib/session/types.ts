/**
 * Session Management Types
 * @module session/types
 */

export type NoteType = 'progress' | 'intake' | 'crisis';

export type NoteStatus = 'draft' | 'signed';

export type CPTCode = '90834' | '90837' | '90836' | '90791' | '90832';

export interface CPTCodeInfo {
  code: CPTCode;
  description: string;
  duration: string;
  fee: number;
}

export const CPT_CODES: Record<CPTCode, CPTCodeInfo> = {
  '90832': {
    code: '90832',
    description: 'Individual Psychotherapy (16-37 min)',
    duration: '16-37 min',
    fee: 85,
  },
  '90834': {
    code: '90834',
    description: 'Individual Psychotherapy (38-52 min)',
    duration: '38-52 min',
    fee: 130,
  },
  '90837': {
    code: '90837',
    description: 'Individual Psychotherapy (53+ min)',
    duration: '53+ min',
    fee: 175,
  },
  '90836': {
    code: '90836',
    description: 'Individual Psychotherapy (53+ min) - Extended',
    duration: '53+ min',
    fee: 185,
  },
  '90791': {
    code: '90791',
    description: 'Psychiatric Diagnostic Evaluation',
    duration: '60-90 min',
    fee: 250,
  },
};

export interface Session {
  id: string;
  practice_id: string;
  patient_id: string;
  provider_id: string;
  provider_name: string;
  provider_credentials?: string;
  appointment_id?: string;

  // Session timing
  session_date: string;
  start_time?: string;
  end_time?: string;
  total_minutes: number;

  // Note details
  note_type: NoteType;
  cpt_code: CPTCode;
  cpt_override: boolean;

  // Content
  subjective?: string;
  objective?: string;
  assessment?: string;
  plan?: string;
  chief_complaint?: string;
  clinical_measures?: Record<string, string | number>;

  // For intake notes
  biopsychosocial_history?: string;
  family_history?: string;
  social_history?: string;

  // For crisis notes
  safety_assessment?: string;
  si_hi_screening?: string;
  safety_plan?: string;

  // Full note content (AI generated or edited)
  note_content?: string;

  // Status
  status: NoteStatus;
  is_late_entry: boolean;

  // Timestamps
  last_saved_at?: string;
  signed_at?: string;
  signed_by?: string;
  signature_line?: string;

  created_at: string;
  updated_at: string;
}

export interface SessionAddendum {
  id: string;
  session_id: string;
  author_id: string;
  author_name: string;
  content: string;
  created_at: string;
}

export interface SessionDraft {
  session: Session;
  days_since_session: number;
  warning_level: 'none' | 'low' | 'medium' | 'high';
}

export interface CreateSessionInput {
  practice_id: string;
  patient_id: string;
  provider_id: string;
  provider_name: string;
  provider_credentials?: string;
  appointment_id?: string;
  session_date: string;
  note_type: NoteType;
}

export interface UpdateSessionInput {
  subjective?: string;
  objective?: string;
  assessment?: string;
  plan?: string;
  chief_complaint?: string;
  clinical_measures?: Record<string, string | number>;
  biopsychosocial_history?: string;
  family_history?: string;
  social_history?: string;
  safety_assessment?: string;
  si_hi_screening?: string;
  safety_plan?: string;
  note_content?: string;
  cpt_code?: CPTCode;
  cpt_override?: boolean;
}

export interface SignSessionInput {
  provider_id: string;
  provider_name: string;
  provider_credentials?: string;
}

export interface CreateAddendumInput {
  session_id: string;
  author_id: string;
  author_name: string;
  content: string;
}

/**
 * Get suggested CPT code based on session duration
 */
export function suggestCPTCode(durationMinutes: number, noteType: NoteType): CPTCode {
  // Intake/evaluation always uses 90791
  if (noteType === 'intake') {
    return '90791';
  }

  // For progress and crisis notes, base on duration
  if (durationMinutes < 37) {
    return '90834'; // 30 min session
  } else if (durationMinutes >= 37 && durationMinutes <= 52) {
    return '90837'; // 45 min session
  } else {
    return '90836'; // 53+ min session (primary)
  }
}

/**
 * Calculate warning level for unsigned notes
 */
export function calculateWarningLevel(daysSinceSession: number): SessionDraft['warning_level'] {
  if (daysSinceSession <= 1) return 'none';
  if (daysSinceSession <= 2) return 'low';
  if (daysSinceSession <= 3) return 'medium';
  return 'high';
}

/**
 * Check if a note is a late entry (signed > 24 hours after session)
 */
export function isLateEntry(sessionDate: string, signedAt: string): boolean {
  const sessionTime = new Date(sessionDate).getTime();
  const signedTime = new Date(signedAt).getTime();
  const hoursDiff = (signedTime - sessionTime) / (1000 * 60 * 60);
  return hoursDiff > 24;
}

/**
 * Format duration as HH:MM:SS
 */
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Format duration as "X min" for display
 */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}
