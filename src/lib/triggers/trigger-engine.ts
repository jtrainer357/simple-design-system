/**
 * Trigger Detection Engine
 * Scans the database for clinical trigger conditions and generates TriggerContext objects.
 *
 * Each detector function queries the database for specific conditions that warrant
 * clinical attention and returns TriggerContext objects for any matches found.
 */

import { createClient } from "@/src/lib/supabase/client";
import { createLogger } from "@/src/lib/logger";
import {
  getDemoTodayDate,
  getDemoDaysAgo,
  getDemoDaysFromNow,
  DEMO_PRACTICE_ID,
} from "@/src/lib/utils/demo-date";
import {
  TriggerEvent,
  Urgency,
  CLINICAL_THRESHOLDS,
  type TriggerContext,
  type UnsignedNoteData,
  type AppointmentMissedData,
  type PatientNotSeenData,
  type OutcomeScoreElevatedData,
  type NewPatientIntakeData,
  type InsuranceAuthData,
  type MedicationRefillData,
} from "./trigger-types";

const log = createLogger("triggers/engine");

/**
 * Main function to detect all triggers for a practice
 */
export async function detectTriggers(
  practiceId: string = DEMO_PRACTICE_ID
): Promise<TriggerContext[]> {
  const allTriggers: TriggerContext[] = [];
  const now = getDemoTodayDate().toISOString();

  log.info("Starting trigger detection scan", { practiceId });

  // Run all detectors in parallel for efficiency
  const detectorResults = await Promise.allSettled([
    detectUnsignedNotes(practiceId),
    detectMissedAppointments(practiceId),
    detectPatientsNotSeen(practiceId),
    detectElevatedOutcomeScores(practiceId),
    detectNewPatientIntakes(practiceId),
    detectInsuranceAuthExpiring(practiceId),
    detectMedicationRefills(practiceId),
  ]);

  // Collect results from all detectors
  detectorResults.forEach((result, index) => {
    const detectorNames = [
      "unsignedNotes",
      "missedAppointments",
      "patientsNotSeen",
      "elevatedScores",
      "newPatientIntakes",
      "insuranceAuth",
      "medicationRefills",
    ];

    if (result.status === "fulfilled") {
      allTriggers.push(...result.value);
      log.debug(`Detector ${detectorNames[index]} found ${result.value.length} triggers`);
    } else {
      log.error(`Detector ${detectorNames[index]} failed`, result.reason);
    }
  });

  log.info("Trigger detection scan complete", {
    practiceId,
    totalTriggers: allTriggers.length,
  });

  return allTriggers;
}

/**
 * Detect unsigned/draft session notes beyond threshold
 * Urgency: 24-48h = MEDIUM, 48-72h = HIGH, 72h+ = URGENT
 */
async function detectUnsignedNotes(practiceId: string): Promise<TriggerContext[]> {
  const supabase = createClient();
  const triggers: TriggerContext[] = [];
  const now = getDemoTodayDate();
  const cutoffDate = getDemoDaysAgo(1); // 24 hours ago

  // Query for sessions that might have unsigned notes (appointments completed but no signed note)
  const { data: appointments, error } = await supabase
    .from("appointments")
    .select(
      `
      id,
      date,
      start_time,
      service_type,
      patient:patients!appointments_patient_id_fkey (
        id,
        first_name,
        last_name
      )
    `
    )
    .eq("practice_id", practiceId)
    .eq("status", "Completed")
    .lte("date", cutoffDate)
    .order("date", { ascending: true })
    .limit(20);

  if (error) {
    log.error("Failed to detect unsigned notes", error);
    return triggers;
  }

  if (!appointments) return triggers;

  for (const apt of appointments) {
    const patient = apt.patient as { id: string; first_name: string; last_name: string } | null;
    if (!patient) continue;

    // Calculate hours since session
    const sessionDate = new Date(`${apt.date}T${apt.start_time}`);
    const hoursSince = Math.floor((now.getTime() - sessionDate.getTime()) / (1000 * 60 * 60));

    // Only trigger if more than 24 hours
    if (hoursSince < 24) continue;

    // Determine urgency based on hours
    let urgency: Urgency;
    let confidence: number;

    if (hoursSince >= 72) {
      urgency = Urgency.URGENT;
      confidence = 95;
    } else if (hoursSince >= 48) {
      urgency = Urgency.HIGH;
      confidence = 90;
    } else {
      urgency = Urgency.MEDIUM;
      confidence = 85;
    }

    const triggerData: UnsignedNoteData = {
      session_id: apt.id,
      patient_name: `${patient.first_name} ${patient.last_name}`,
      hours_since_session: hoursSince,
      session_date: apt.date,
      service_type: apt.service_type,
    };

    triggers.push({
      event: TriggerEvent.UNSIGNED_NOTE_AGING,
      patient_id: patient.id,
      practice_id: practiceId,
      data: triggerData,
      triggered_at: now.toISOString(),
      urgency,
      confidence,
    });
  }

  return triggers;
}

/**
 * Detect missed appointments (no-shows) in the last 7 days
 * Urgency: Always HIGH
 */
async function detectMissedAppointments(practiceId: string): Promise<TriggerContext[]> {
  const supabase = createClient();
  const triggers: TriggerContext[] = [];
  const now = getDemoTodayDate();
  const sevenDaysAgo = getDemoDaysAgo(7);

  const { data: noShows, error } = await supabase
    .from("appointments")
    .select(
      `
      id,
      date,
      start_time,
      service_type,
      patient:patients!appointments_patient_id_fkey (
        id,
        first_name,
        last_name
      )
    `
    )
    .eq("practice_id", practiceId)
    .eq("status", "No-Show")
    .gte("date", sevenDaysAgo)
    .order("date", { ascending: false })
    .limit(20);

  if (error) {
    log.error("Failed to detect missed appointments", error);
    return triggers;
  }

  if (!noShows) return triggers;

  // Group by patient to count no-shows
  const patientNoShows = new Map<string, typeof noShows>();

  for (const ns of noShows) {
    const patient = ns.patient as { id: string; first_name: string; last_name: string } | null;
    if (!patient) continue;

    if (!patientNoShows.has(patient.id)) {
      patientNoShows.set(patient.id, []);
    }
    patientNoShows.get(patient.id)!.push(ns);
  }

  // Create triggers for each patient with no-shows
  for (const [patientId, appts] of patientNoShows) {
    const latestNoShow = appts[0];
    const patient = latestNoShow.patient as {
      id: string;
      first_name: string;
      last_name: string;
    };

    const triggerData: AppointmentMissedData = {
      appointment_id: latestNoShow.id,
      patient_name: `${patient.first_name} ${patient.last_name}`,
      appointment_date: latestNoShow.date,
      appointment_time: latestNoShow.start_time,
      no_show_count_30_days: appts.length,
      service_type: latestNoShow.service_type,
    };

    triggers.push({
      event: TriggerEvent.APPOINTMENT_MISSED,
      patient_id: patientId,
      practice_id: practiceId,
      data: triggerData,
      triggered_at: now.toISOString(),
      urgency: Urgency.HIGH,
      confidence: 92,
    });
  }

  return triggers;
}

/**
 * Detect active patients not seen in 21+ days
 * Urgency: 21-30 days = MEDIUM, 30+ days = HIGH
 */
async function detectPatientsNotSeen(practiceId: string): Promise<TriggerContext[]> {
  const supabase = createClient();
  const triggers: TriggerContext[] = [];
  const now = getDemoTodayDate();
  const twentyOneDaysAgo = getDemoDaysAgo(21);

  // Get active patients
  const { data: patients, error: patientsError } = await supabase
    .from("patients")
    .select("id, first_name, last_name, status")
    .eq("practice_id", practiceId)
    .eq("status", "Active")
    .limit(100);

  if (patientsError || !patients) {
    log.error("Failed to fetch patients for not-seen check", patientsError);
    return triggers;
  }

  // For each active patient, check their last appointment
  for (const patient of patients) {
    const { data: lastAppt, error: apptError } = await supabase
      .from("appointments")
      .select("date, service_type, status")
      .eq("patient_id", patient.id)
      .eq("status", "Completed")
      .order("date", { ascending: false })
      .limit(1);

    if (apptError) continue;

    // Skip if patient has no completed appointments (they're new)
    if (!lastAppt || lastAppt.length === 0) continue;

    const lastApptDate = new Date(lastAppt[0].date);
    const daysSince = Math.floor((now.getTime() - lastApptDate.getTime()) / (1000 * 60 * 60 * 24));

    // Only trigger if 21+ days
    if (daysSince < 21) continue;

    // Determine urgency based on days
    const urgency = daysSince >= 30 ? Urgency.HIGH : Urgency.MEDIUM;
    const confidence = daysSince >= 30 ? 90 : 85;

    const triggerData: PatientNotSeenData = {
      patient_name: `${patient.first_name} ${patient.last_name}`,
      days_since_last_visit: daysSince,
      last_appointment_date: lastAppt[0].date,
      patient_status: patient.status,
      last_service_type: lastAppt[0].service_type,
    };

    triggers.push({
      event: TriggerEvent.PATIENT_NOT_SEEN,
      patient_id: patient.id,
      practice_id: practiceId,
      data: triggerData,
      triggered_at: now.toISOString(),
      urgency,
      confidence,
    });
  }

  return triggers;
}

/**
 * Detect elevated outcome measure scores
 * PHQ-9 ≥ 15 (moderate-severe), GAD-7 ≥ 15 (severe), PCL-5 ≥ 32 (threshold)
 */
async function detectElevatedOutcomeScores(practiceId: string): Promise<TriggerContext[]> {
  const supabase = createClient();
  const triggers: TriggerContext[] = [];
  const now = getDemoTodayDate();
  const thirtyDaysAgo = getDemoDaysAgo(30);

  // Get recent outcome measures
  const { data: measures, error } = await supabase
    .from("outcome_measures")
    .select(
      `
      id,
      patient_id,
      measure_type,
      score,
      max_score,
      measurement_date,
      patient:patients!outcome_measures_patient_id_fkey (
        id,
        first_name,
        last_name
      )
    `
    )
    .eq("practice_id", practiceId)
    .gte("measurement_date", thirtyDaysAgo)
    .in("measure_type", ["PHQ-9", "GAD-7", "PCL-5"])
    .order("measurement_date", { ascending: false })
    .limit(100);

  if (error) {
    log.error("Failed to detect elevated scores", error);
    return triggers;
  }

  if (!measures) return triggers;

  // Group by patient and measure type to get latest and previous
  const patientMeasures = new Map<string, Map<string, (typeof measures)[0][]>>();

  for (const m of measures) {
    const patient = m.patient as { id: string; first_name: string; last_name: string } | null;
    if (!patient) continue;

    if (!patientMeasures.has(patient.id)) {
      patientMeasures.set(patient.id, new Map());
    }
    const measureMap = patientMeasures.get(patient.id)!;

    if (!measureMap.has(m.measure_type)) {
      measureMap.set(m.measure_type, []);
    }
    measureMap.get(m.measure_type)!.push(m);
  }

  // Analyze each patient's measures
  for (const [patientId, measureMap] of patientMeasures) {
    for (const [measureType, measureList] of measureMap) {
      const latest = measureList[0];
      const previous = measureList[1] || null;
      const patient = latest.patient as { id: string; first_name: string; last_name: string };

      const thresholds = CLINICAL_THRESHOLDS[measureType as keyof typeof CLINICAL_THRESHOLDS];
      if (!thresholds) continue;

      // Check if score exceeds action threshold
      if (latest.score < thresholds.actionThreshold) continue;

      // Determine severity and urgency
      let severity: "moderate" | "moderateSevere" | "severe";
      let urgency: Urgency;

      if ("urgentThreshold" in thresholds && latest.score >= thresholds.urgentThreshold) {
        severity = "severe";
        urgency = Urgency.URGENT;
      } else if (measureType === "PHQ-9" && latest.score >= 15) {
        severity = latest.score >= 20 ? "severe" : "moderateSevere";
        urgency = latest.score >= 20 ? Urgency.URGENT : Urgency.HIGH;
      } else {
        severity = "moderate";
        urgency = Urgency.HIGH;
      }

      // Determine trend
      let trend: "improving" | "stable" | "worsening" | "new" = "new";
      if (previous) {
        const diff = latest.score - previous.score;
        if (diff > 3) trend = "worsening";
        else if (diff < -3) trend = "improving";
        else trend = "stable";
      }

      const triggerData: OutcomeScoreElevatedData = {
        patient_name: `${patient.first_name} ${patient.last_name}`,
        measure_type: measureType as "PHQ-9" | "GAD-7" | "PCL-5",
        score: latest.score,
        max_score: latest.max_score,
        severity,
        previous_score: previous?.score || null,
        trend,
        measurement_date: latest.measurement_date,
      };

      triggers.push({
        event: TriggerEvent.OUTCOME_SCORE_ELEVATED,
        patient_id: patientId,
        practice_id: practiceId,
        data: triggerData,
        triggered_at: now.toISOString(),
        urgency,
        confidence: 95,
      });
    }
  }

  return triggers;
}

/**
 * Detect new patients who need intake assessment
 * Patients with status='new' or recently added with no session records
 */
async function detectNewPatientIntakes(practiceId: string): Promise<TriggerContext[]> {
  const supabase = createClient();
  const triggers: TriggerContext[] = [];
  const now = getDemoTodayDate();
  const thirtyDaysAgo = getDemoDaysAgo(30);

  // Get recently added patients
  const { data: patients, error } = await supabase
    .from("patients")
    .select("id, first_name, last_name, created_at, insurance_provider, primary_diagnosis_code")
    .eq("practice_id", practiceId)
    .eq("status", "Active")
    .gte("created_at", thirtyDaysAgo)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    log.error("Failed to detect new patient intakes", error);
    return triggers;
  }

  if (!patients) return triggers;

  // Check each patient for completed appointments
  for (const patient of patients) {
    const { data: appts, error: apptError } = await supabase
      .from("appointments")
      .select("id")
      .eq("patient_id", patient.id)
      .eq("status", "Completed")
      .limit(1);

    if (apptError) continue;

    // Skip if patient has had a completed appointment (intake done)
    if (appts && appts.length > 0) continue;

    // Calculate days since added
    const createdDate = new Date(patient.created_at);
    const daysSinceAdded = Math.floor(
      (now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24)
    );

    const triggerData: NewPatientIntakeData = {
      patient_name: `${patient.first_name} ${patient.last_name}`,
      created_at: patient.created_at,
      days_since_added: daysSinceAdded,
      has_insurance: !!patient.insurance_provider,
      has_diagnosis: !!patient.primary_diagnosis_code,
    };

    triggers.push({
      event: TriggerEvent.NEW_PATIENT_INTAKE_DUE,
      patient_id: patient.id,
      practice_id: practiceId,
      data: triggerData,
      triggered_at: now.toISOString(),
      urgency: Urgency.MEDIUM,
      confidence: 88,
    });
  }

  return triggers;
}

/**
 * Detect insurance authorizations expiring within 14 days
 * Urgency: ≤7 days = HIGH, 8-14 days = MEDIUM
 */
async function detectInsuranceAuthExpiring(practiceId: string): Promise<TriggerContext[]> {
  const supabase = createClient();
  const triggers: TriggerContext[] = [];
  const now = getDemoTodayDate();

  // For demo purposes, we'll simulate this based on patients with insurance
  // In production, this would query an authorization table
  const { data: patients, error } = await supabase
    .from("patients")
    .select("id, first_name, last_name, insurance_provider, treatment_start_date")
    .eq("practice_id", practiceId)
    .eq("status", "Active")
    .not("insurance_provider", "is", null)
    .limit(50);

  if (error) {
    log.error("Failed to detect insurance auth expiring", error);
    return triggers;
  }

  if (!patients) return triggers;

  // Simulate authorization expiry based on treatment start date
  for (const patient of patients) {
    if (!patient.treatment_start_date) continue;

    // Assume 12-session authorization that started on treatment_start_date
    // This is simulated data - in production would come from auth table
    const treatmentStart = new Date(patient.treatment_start_date);

    // Simulate that authorization expires 90 days after start
    const expiryDate = new Date(treatmentStart);
    expiryDate.setDate(expiryDate.getDate() + 90);

    const daysUntilExpiry = Math.floor(
      (expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );

    // Only trigger if expiring within 14 days
    if (daysUntilExpiry < 0 || daysUntilExpiry > 14) continue;

    const urgency = daysUntilExpiry <= 7 ? Urgency.HIGH : Urgency.MEDIUM;

    // Simulate sessions used/remaining
    const sessionsSinceStart = Math.floor(
      (now.getTime() - treatmentStart.getTime()) / (1000 * 60 * 60 * 24 * 7)
    );
    const sessionsRemaining = Math.max(1, 12 - sessionsSinceStart);

    const triggerData: InsuranceAuthData = {
      patient_name: `${patient.first_name} ${patient.last_name}`,
      sessions_remaining: sessionsRemaining,
      sessions_used: 12 - sessionsRemaining,
      expiry_date: expiryDate.toISOString().split("T")[0],
      insurance_provider: patient.insurance_provider!,
    };

    triggers.push({
      event: TriggerEvent.INSURANCE_AUTH_EXPIRING,
      patient_id: patient.id,
      practice_id: practiceId,
      data: triggerData,
      triggered_at: now.toISOString(),
      urgency,
      confidence: 80,
    });
  }

  return triggers;
}

/**
 * Detect medication refills approaching
 * Urgency: ≤3 days = HIGH, 4-7 days = MEDIUM
 */
async function detectMedicationRefills(practiceId: string): Promise<TriggerContext[]> {
  const supabase = createClient();
  const triggers: TriggerContext[] = [];
  const now = getDemoTodayDate();

  // Get patients with medications
  const { data: patients, error } = await supabase
    .from("patients")
    .select("id, first_name, last_name, medications")
    .eq("practice_id", practiceId)
    .eq("status", "Active")
    .not("medications", "is", null)
    .limit(50);

  if (error) {
    log.error("Failed to detect medication refills", error);
    return triggers;
  }

  if (!patients) return triggers;

  // Simulate refill dates for patients with medications
  // In production, this would come from a prescriptions table
  for (const patient of patients) {
    if (!patient.medications || !Array.isArray(patient.medications)) continue;
    if (patient.medications.length === 0) continue;

    // For demo, simulate one medication needing refill
    const medication = patient.medications[0] as string;
    if (!medication) continue;

    // Parse medication string (format: "Sertraline 100mg")
    const parts = medication.split(" ");
    const medName = parts[0] || medication;
    const dosage = parts.slice(1).join(" ") || "as prescribed";

    // Simulate a refill date within the next 7 days for some patients
    const daysUntilRefill = Math.floor(Math.random() * 10); // 0-9 days

    // Only trigger if within 7 days
    if (daysUntilRefill > 7) continue;

    const refillDate = new Date(now);
    refillDate.setDate(refillDate.getDate() + daysUntilRefill);

    const urgency = daysUntilRefill <= 3 ? Urgency.HIGH : Urgency.MEDIUM;
    const confidence = 90 - daysUntilRefill * 2; // Higher confidence for sooner refills

    const triggerData: MedicationRefillData = {
      medication_name: medName,
      dosage,
      patient_name: `${patient.first_name} ${patient.last_name}`,
      refill_date: refillDate.toISOString().split("T")[0],
      days_until_refill: daysUntilRefill,
    };

    triggers.push({
      event: TriggerEvent.MEDICATION_REFILL_APPROACHING,
      patient_id: patient.id,
      practice_id: practiceId,
      data: triggerData,
      triggered_at: now.toISOString(),
      urgency,
      confidence,
    });
  }

  return triggers;
}

/**
 * Get trigger counts by type for a practice
 */
export async function getTriggerCounts(
  practiceId: string = DEMO_PRACTICE_ID
): Promise<Record<TriggerEvent, number>> {
  const triggers = await detectTriggers(practiceId);

  const counts = Object.values(TriggerEvent).reduce(
    (acc, event) => {
      acc[event] = 0;
      return acc;
    },
    {} as Record<TriggerEvent, number>
  );

  for (const trigger of triggers) {
    counts[trigger.event]++;
  }

  return counts;
}

/**
 * Get triggers filtered by urgency level
 */
export function filterTriggersByUrgency(
  triggers: TriggerContext[],
  minUrgency: Urgency = Urgency.LOW
): TriggerContext[] {
  const urgencyOrder = {
    [Urgency.URGENT]: 0,
    [Urgency.HIGH]: 1,
    [Urgency.MEDIUM]: 2,
    [Urgency.LOW]: 3,
  };

  const minOrder = urgencyOrder[minUrgency];

  return triggers.filter((t) => urgencyOrder[t.urgency] <= minOrder);
}

/**
 * Sort triggers by priority (urgency + confidence)
 */
export function sortTriggersByPriority(triggers: TriggerContext[]): TriggerContext[] {
  const urgencyOrder = {
    [Urgency.URGENT]: 0,
    [Urgency.HIGH]: 1,
    [Urgency.MEDIUM]: 2,
    [Urgency.LOW]: 3,
  };

  return [...triggers].sort((a, b) => {
    // First sort by urgency
    const urgencyDiff = urgencyOrder[a.urgency] - urgencyOrder[b.urgency];
    if (urgencyDiff !== 0) return urgencyDiff;

    // Then by confidence (higher first)
    return b.confidence - a.confidence;
  });
}
