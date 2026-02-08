/**
 * Trigger Event Types
 * Defines all clinical trigger events for the substrate intelligence layer.
 *
 * The substrate continuously scans for these conditions and generates
 * prioritized action cards when triggers are detected.
 */

/**
 * All possible clinical trigger events that the substrate monitors
 */
export enum TriggerEvent {
  /** A session was completed and signed */
  SESSION_SIGNED = "SESSION_SIGNED",

  /** An outcome measure was scored (PHQ-9, GAD-7, PCL-5) */
  OUTCOME_MEASURE_SCORED = "OUTCOME_MEASURE_SCORED",

  /** Patient missed a scheduled appointment */
  APPOINTMENT_MISSED = "APPOINTMENT_MISSED",

  /** Medication refill date approaching */
  MEDICATION_REFILL_APPROACHING = "MEDICATION_REFILL_APPROACHING",

  /** Session note remains unsigned/draft beyond threshold */
  UNSIGNED_NOTE_AGING = "UNSIGNED_NOTE_AGING",

  /** Insurance authorization sessions are running out or expiring */
  INSURANCE_AUTH_EXPIRING = "INSURANCE_AUTH_EXPIRING",

  /** Active patient hasn't been seen in 21+ days */
  PATIENT_NOT_SEEN = "PATIENT_NOT_SEEN",

  /** Outcome measure score exceeds clinical threshold */
  OUTCOME_SCORE_ELEVATED = "OUTCOME_SCORE_ELEVATED",

  /** New patient needs intake assessment */
  NEW_PATIENT_INTAKE_DUE = "NEW_PATIENT_INTAKE_DUE",

  /** Treatment plan is about to expire */
  TREATMENT_PLAN_EXPIRING = "TREATMENT_PLAN_EXPIRING",
}

/**
 * Urgency levels for triggered actions
 */
export enum Urgency {
  /** Requires immediate attention - safety concerns, critical deadlines */
  URGENT = "urgent",

  /** High priority - should be addressed today or within 24 hours */
  HIGH = "high",

  /** Medium priority - should be addressed within 3-5 days */
  MEDIUM = "medium",

  /** Low priority - informational or can wait until next visit */
  LOW = "low",
}

/**
 * Action timeframes for when the action should be completed
 */
export type ActionTimeframe =
  | "Immediate"
  | "Within 24 hours"
  | "Within 3 days"
  | "This week"
  | "Next visit";

/**
 * Confidence score range (0-100)
 * Higher scores indicate more reliable trigger detection
 */
export type ConfidenceScore = number; // 0-100

/**
 * Clinical thresholds for outcome measures
 */
export const CLINICAL_THRESHOLDS = {
  "PHQ-9": {
    minimal: 4, // 0-4: Minimal
    mild: 9, // 5-9: Mild
    moderate: 14, // 10-14: Moderate
    moderateSevere: 19, // 15-19: Moderately Severe
    severe: 27, // 20-27: Severe
    actionThreshold: 15, // Triggers action at moderately severe
    urgentThreshold: 20, // Urgent at severe
    maxScore: 27,
  },
  "GAD-7": {
    minimal: 4, // 0-4: Minimal
    mild: 9, // 5-9: Mild
    moderate: 14, // 10-14: Moderate
    severe: 21, // 15-21: Severe
    actionThreshold: 15, // Triggers action at severe
    maxScore: 21,
  },
  "PCL-5": {
    subclinical: 31, // 0-31: Below threshold
    threshold: 32, // 32+: PTSD threshold
    severe: 50, // 50+: Severe symptoms
    actionThreshold: 32, // Triggers action at threshold
    urgentThreshold: 50, // Urgent at severe
    maxScore: 80,
  },
} as const;

/**
 * Context provided with each triggered event
 */
export interface TriggerContext {
  /** The type of event that was triggered */
  event: TriggerEvent;

  /** The patient associated with this trigger */
  patient_id: string;

  /** The practice this trigger belongs to */
  practice_id: string;

  /** Event-specific data payload */
  data: TriggerData;

  /** When the trigger was detected */
  triggered_at: string;

  /** Calculated urgency level */
  urgency: Urgency;

  /** Confidence in the trigger detection (0-100) */
  confidence: ConfidenceScore;
}

/**
 * Union type for all trigger-specific data payloads
 */
export type TriggerData =
  | UnsignedNoteData
  | AppointmentMissedData
  | MedicationRefillData
  | InsuranceAuthData
  | PatientNotSeenData
  | OutcomeScoreElevatedData
  | NewPatientIntakeData
  | TreatmentPlanExpiringData
  | GenericTriggerData;

/**
 * Data for UNSIGNED_NOTE_AGING trigger
 */
export interface UnsignedNoteData {
  session_id: string;
  patient_name: string;
  hours_since_session: number;
  session_date: string;
  service_type?: string;
}

/**
 * Data for APPOINTMENT_MISSED trigger
 */
export interface AppointmentMissedData {
  appointment_id: string;
  patient_name: string;
  appointment_date: string;
  appointment_time: string;
  no_show_count_30_days: number;
  service_type?: string;
}

/**
 * Data for MEDICATION_REFILL_APPROACHING trigger
 */
export interface MedicationRefillData {
  medication_name: string;
  dosage: string;
  patient_name: string;
  refill_date: string;
  days_until_refill: number;
  prescription_id?: string;
}

/**
 * Data for INSURANCE_AUTH_EXPIRING trigger
 */
export interface InsuranceAuthData {
  patient_name: string;
  sessions_remaining: number;
  sessions_used: number;
  expiry_date: string;
  insurance_provider: string;
  authorization_number?: string;
}

/**
 * Data for PATIENT_NOT_SEEN trigger
 */
export interface PatientNotSeenData {
  patient_name: string;
  days_since_last_visit: number;
  last_appointment_date: string;
  patient_status: string;
  last_service_type?: string;
}

/**
 * Data for OUTCOME_SCORE_ELEVATED trigger
 */
export interface OutcomeScoreElevatedData {
  patient_name: string;
  measure_type: "PHQ-9" | "GAD-7" | "PCL-5";
  score: number;
  max_score: number;
  severity: "moderate" | "moderateSevere" | "severe";
  previous_score: number | null;
  trend: "improving" | "stable" | "worsening" | "new";
  measurement_date: string;
}

/**
 * Data for NEW_PATIENT_INTAKE_DUE trigger
 */
export interface NewPatientIntakeData {
  patient_name: string;
  created_at: string;
  days_since_added: number;
  has_insurance: boolean;
  has_diagnosis: boolean;
}

/**
 * Data for TREATMENT_PLAN_EXPIRING trigger
 */
export interface TreatmentPlanExpiringData {
  patient_name: string;
  plan_expiry_date: string;
  days_until_expiry: number;
  plan_id?: string;
}

/**
 * Generic trigger data for extensibility
 */
export interface GenericTriggerData {
  [key: string]: unknown;
}

/**
 * Suggested action types for action cards
 */
export type SuggestedActionType =
  | "sign_note"
  | "medication_action"
  | "appointment_create"
  | "appointment_reschedule"
  | "message_send"
  | "call_patient"
  | "review_chart"
  | "update_treatment_plan"
  | "verify_insurance"
  | "complete_intake"
  | "safety_assessment"
  | "complete_task"
  | "dismiss"
  | "snooze";

/**
 * A suggested action that appears on the action card
 */
export interface SuggestedAction {
  /** Unique identifier for the action */
  id: string;

  /** Display label for the action button/chip */
  label: string;

  /** Type of action to execute when clicked */
  type: SuggestedActionType;

  /** Additional data needed to execute the action */
  metadata?: Record<string, unknown>;
}

/**
 * Generated priority action from a trigger
 */
export interface SubstrateAction {
  /** Unique action ID */
  id: string;

  /** Practice this action belongs to */
  practice_id: string;

  /** Patient this action relates to */
  patient_id: string;

  /** The trigger event that generated this action */
  trigger_event: TriggerEvent;

  /** Calculated urgency level */
  urgency: Urgency;

  /** AI confidence score (0-100) */
  confidence: ConfidenceScore;

  /** Short action title */
  title: string;

  /** Clinical context paragraph (AI generated) */
  context: string;

  /** When the action should be completed */
  time_frame: ActionTimeframe;

  /** List of suggested actions */
  suggested_actions: SuggestedAction[];

  /** Current status */
  status: "active" | "completed" | "dismissed" | "snoozed";

  /** Original trigger data */
  source_data: TriggerData;

  /** When the action was generated */
  generated_at: string;

  /** When completed (if applicable) */
  completed_at?: string;

  /** Who completed it (if applicable) */
  completed_by?: string;

  /** When dismissed (if applicable) */
  dismissed_at?: string;

  /** Reason for dismissal */
  dismissed_reason?: string;

  /** Snooze until date (if applicable) */
  snoozed_until?: string;
}

/**
 * Result from a substrate scan
 */
export interface SubstrateScanResult {
  /** Practice that was scanned */
  practice_id: string;

  /** When the scan started */
  started_at: string;

  /** When the scan completed */
  completed_at: string;

  /** Duration in milliseconds */
  duration_ms: number;

  /** Number of triggers detected by type */
  triggers_detected: Record<TriggerEvent, number>;

  /** Number of actions generated */
  actions_generated: number;

  /** Any errors encountered */
  errors: string[];
}

/**
 * Options for scanning
 */
export interface ScanOptions {
  /** Only detect specific trigger types */
  triggerTypes?: TriggerEvent[];

  /** Force refresh even if recently scanned */
  force?: boolean;

  /** Skip AI generation and use templates only */
  skipAI?: boolean;
}
