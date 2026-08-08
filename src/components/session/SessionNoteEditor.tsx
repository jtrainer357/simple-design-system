"use client";

import * as React from "react";
import { Save, Lock, FileText, PenLine } from "lucide-react";
import { Button } from "@/design-system/components/ui/button";
import { Card } from "@/design-system/components/ui/card";
import { Badge } from "@/design-system/components/ui/badge";
import { Heading, Text } from "@/design-system/components/ui/typography";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/design-system/components/ui/tabs";
import { cn } from "@/design-system/lib/utils";
import { SessionTimer } from "./SessionTimer";
import { NoteTypeBadge } from "./NoteTypeSelector";
import { SaveStatusIndicator, useAutoSave } from "./SaveStatusIndicator";
import type { Session, NoteType, CPTCode, UpdateSessionInput } from "@/src/lib/session/types";
import { CPT_CODES } from "@/src/lib/session/types";

interface SessionNoteEditorProps {
  session: Session;
  isRecording?: boolean;
  onSave: (data: UpdateSessionInput) => Promise<void>;
  onSignAndLock: () => void;
  className?: string;
}

export function SessionNoteEditor({
  session,
  isRecording = false,
  onSave,
  onSignAndLock,
  className,
}: SessionNoteEditorProps) {
  // Form state
  const [formData, setFormData] = React.useState<UpdateSessionInput>({
    chief_complaint: session.chief_complaint || "",
    subjective: session.subjective || "",
    objective: session.objective || "",
    assessment: session.assessment || "",
    plan: session.plan || "",
    note_content: session.note_content || "",
    cpt_code: session.cpt_code,
    cpt_override: session.cpt_override,
    // Intake specific
    biopsychosocial_history: session.biopsychosocial_history || "",
    family_history: session.family_history || "",
    social_history: session.social_history || "",
    // Crisis specific
    safety_assessment: session.safety_assessment || "",
    si_hi_screening: session.si_hi_screening || "",
    safety_plan: session.safety_plan || "",
  });

  // Auto-save hook
  const { status, lastSavedAt, error, saveNow } = useAutoSave({
    data: formData,
    onSave: async (data) => {
      await onSave(data as UpdateSessionInput);
    },
    debounceMs: 30000, // 30 seconds
    enabled: session.status === "draft",
  });

  // Update form field
  const updateField = (field: keyof UpdateSessionInput, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Handle CPT change from timer
  const handleCPTChange = (code: CPTCode, isOverride: boolean) => {
    setFormData((prev) => ({
      ...prev,
      cpt_code: code,
      cpt_override: isOverride,
    }));
  };

  const isLocked = session.status === "signed";
  const cptInfo = CPT_CODES[formData.cpt_code || session.cpt_code];

  // Render field based on locked state
  const renderField = (
    label: string,
    field: keyof UpdateSessionInput,
    placeholder: string,
    rows: number = 4
  ) => (
    <div className="space-y-2">
      <label className="text-sm font-medium text-muted-foreground">
        {label}
      </label>
      {isLocked ? (
        <div className="rounded-lg bg-muted/50 p-4 text-sm whitespace-pre-wrap">
          {formData[field] || <span className="text-muted-foreground italic">No content</span>}
        </div>
      ) : (
        <textarea
          value={(formData[field] as string) || ""}
          onChange={(e) => updateField(field, e.target.value)}
          placeholder={placeholder}
          rows={rows}
          className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
        />
      )}
    </div>
  );

  return (
    <div className={cn("flex flex-col h-full", className)}>
      {/* Header */}
      <div className="flex items-center justify-between border-b pb-4 mb-4">
        <div className="flex items-center gap-4">
          <NoteTypeBadge type={session.note_type} />
          {isLocked && (
            <Badge className="bg-green-100 text-green-700 gap-1">
              <Lock className="h-3 w-3" />
              Signed & Locked
            </Badge>
          )}
          {session.is_late_entry && (
            <Badge variant="outline" className="border-amber-500 text-amber-600">
              Late Entry
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-4">
          {/* Save status */}
          {!isLocked && (
            <SaveStatusIndicator
              status={status}
              lastSavedAt={lastSavedAt}
              error={error}
            />
          )}
          {/* Timer (during recording) */}
          {isRecording && (
            <SessionTimer
              isRunning={isRecording}
              noteType={session.note_type}
              onCPTChange={handleCPTChange}
            />
          )}
        </div>
      </div>

      {/* Session Info Bar */}
      <Card className="mb-4 p-3 bg-muted/30">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div>
            <span className="text-muted-foreground">Date: </span>
            <span className="font-medium">
              {new Date(session.session_date).toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">Duration: </span>
            <span className="font-medium">{session.total_minutes} min</span>
          </div>
          <div>
            <span className="text-muted-foreground">CPT: </span>
            <Badge variant="secondary" className="font-mono ml-1">
              {formData.cpt_code || session.cpt_code}
            </Badge>
            <span className="ml-1 text-muted-foreground">
              (${cptInfo?.fee || 0})
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">Provider: </span>
            <span className="font-medium">{session.provider_name}</span>
          </div>
        </div>
      </Card>

      {/* Note Content */}
      <div className="flex-1 overflow-y-auto">
        {session.note_type === "progress" && (
          <div className="space-y-6">
            {renderField("Chief Complaint", "chief_complaint", "Reason for today's visit...")}
            {renderField("Subjective", "subjective", "Patient reports...")}
            {renderField("Objective", "objective", "Mental status examination findings...")}
            {renderField("Assessment", "assessment", "Clinical interpretation...")}
            {renderField("Plan", "plan", "Treatment plan and next steps...", 6)}
          </div>
        )}

        {session.note_type === "intake" && (
          <Tabs defaultValue="hpi" className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="hpi">HPI & History</TabsTrigger>
              <TabsTrigger value="psychosocial">Psychosocial</TabsTrigger>
              <TabsTrigger value="mse">Mental Status</TabsTrigger>
              <TabsTrigger value="plan">Assessment & Plan</TabsTrigger>
            </TabsList>

            <TabsContent value="hpi" className="space-y-6">
              {renderField("Chief Complaint", "chief_complaint", "Presenting problem in patient's words...")}
              {renderField("Subjective / History of Present Illness", "subjective", "Onset, duration, course of symptoms...", 8)}
            </TabsContent>

            <TabsContent value="psychosocial" className="space-y-6">
              {renderField("Biopsychosocial History", "biopsychosocial_history", "Past psychiatric history, medical history, substance use...", 8)}
              {renderField("Family History", "family_history", "Family psychiatric and medical history...")}
              {renderField("Social History", "social_history", "Education, employment, relationships, living situation...")}
            </TabsContent>

            <TabsContent value="mse" className="space-y-6">
              {renderField("Mental Status Examination", "objective", "Appearance, behavior, speech, mood, affect, thought process, cognition...", 8)}
            </TabsContent>

            <TabsContent value="plan" className="space-y-6">
              {renderField("Assessment", "assessment", "Diagnostic formulation, risk assessment, diagnoses...")}
              {renderField("Treatment Plan", "plan", "Recommended treatment, frequency, goals, referrals...", 6)}
            </TabsContent>
          </Tabs>
        )}

        {session.note_type === "crisis" && (
          <Tabs defaultValue="crisis" className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="crisis">Crisis Presentation</TabsTrigger>
              <TabsTrigger value="risk">Risk Assessment</TabsTrigger>
              <TabsTrigger value="safety">Safety Plan</TabsTrigger>
              <TabsTrigger value="disposition">Disposition</TabsTrigger>
            </TabsList>

            <TabsContent value="crisis" className="space-y-6">
              {renderField("Chief Complaint", "chief_complaint", "Nature of the crisis...")}
              {renderField("Crisis Presentation", "subjective", "Timeline, precipitating events, current stressors...", 8)}
            </TabsContent>

            <TabsContent value="risk" className="space-y-6">
              {renderField("SI/HI Screening", "si_hi_screening", "Suicidal ideation, intent, plan, means. Homicidal ideation...", 8)}
              {renderField("Safety Assessment", "safety_assessment", "Protective factors, risk stratification, mental status...", 6)}
            </TabsContent>

            <TabsContent value="safety" className="space-y-6">
              {renderField("Safety Plan", "safety_plan", "Warning signs, coping strategies, support contacts, means restriction...", 10)}
            </TabsContent>

            <TabsContent value="disposition" className="space-y-6">
              {renderField("Assessment", "assessment", "Risk level determination, clinical formulation...")}
              {renderField("Disposition & Plan", "plan", "Level of care, follow-up, emergency contacts, notifications...", 6)}
            </TabsContent>
          </Tabs>
        )}
      </div>

      {/* Footer Actions */}
      {!isLocked && (
        <div className="flex items-center justify-between border-t pt-4 mt-4">
          <Button variant="outline" onClick={saveNow} className="gap-2">
            <Save className="h-4 w-4" />
            Save Draft
          </Button>
          <Button
            onClick={onSignAndLock}
            className="gap-2 bg-accent-coral hover:bg-accent-coral/90"
          >
            <PenLine className="h-4 w-4" />
            Sign & Lock
          </Button>
        </div>
      )}

      {/* Signature Line (when locked) */}
      {isLocked && session.signature_line && (
        <div className="border-t pt-4 mt-4">
          <Card className="bg-muted/30 p-4">
            <div className="flex items-center justify-between">
              <div>
                <Text size="sm" className="font-medium">
                  {session.signature_line}
                </Text>
                <Text size="xs" muted className="mt-1">
                  {session.signed_at &&
                    new Date(session.signed_at).toLocaleString("en-US", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                </Text>
              </div>
              <Badge className="bg-green-100 text-green-700">
                ✓ Verified
              </Badge>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
