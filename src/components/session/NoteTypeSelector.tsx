"use client";

import * as React from "react";
import { FileText, ClipboardList, AlertTriangle, Check } from "lucide-react";
import { Card } from "@/design-system/components/ui/card";
import { Badge } from "@/design-system/components/ui/badge";
import { Heading, Text } from "@/design-system/components/ui/typography";
import { cn } from "@/design-system/lib/utils";
import type { NoteType } from "@/src/lib/session/types";

interface NoteTypeOption {
  type: NoteType;
  name: string;
  description: string;
  icon: React.ElementType;
  badge?: string;
  sections: string[];
}

const NOTE_TYPE_OPTIONS: NoteTypeOption[] = [
  {
    type: "progress",
    name: "Progress Note",
    description: "Standard SOAP format for ongoing therapy sessions",
    icon: FileText,
    badge: "Default",
    sections: ["Chief Complaint", "Subjective", "Objective", "Assessment", "Plan"],
  },
  {
    type: "intake",
    name: "Initial Evaluation / Intake",
    description: "Extended template with biopsychosocial history sections",
    icon: ClipboardList,
    sections: [
      "History of Present Illness",
      "Past Psychiatric History",
      "Family History",
      "Social History",
      "Mental Status Exam",
      "Diagnosis",
      "Treatment Plan",
    ],
  },
  {
    type: "crisis",
    name: "Crisis Note",
    description: "Safety assessment with SI/HI screening and safety planning",
    icon: AlertTriangle,
    sections: [
      "Crisis Presentation",
      "Suicide Risk Assessment",
      "Homicide Risk Assessment",
      "Safety Plan",
      "Disposition",
    ],
  },
];

interface NoteTypeSelectorProps {
  value: NoteType;
  onChange: (type: NoteType) => void;
  disabled?: boolean;
  className?: string;
}

export function NoteTypeSelector({
  value,
  onChange,
  disabled = false,
  className,
}: NoteTypeSelectorProps) {
  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between">
        <Heading level={5} className="text-base">
          Session Type
        </Heading>
        <Text size="xs" muted>
          Select the type of note to generate
        </Text>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {NOTE_TYPE_OPTIONS.map((option) => {
          const isSelected = value === option.type;
          const Icon = option.icon;

          return (
            <Card
              key={option.type}
              onClick={() => !disabled && onChange(option.type)}
              className={cn(
                "relative cursor-pointer p-4 transition-all",
                isSelected
                  ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                  : "hover:border-primary/50 hover:bg-muted/50",
                disabled && "cursor-not-allowed opacity-50"
              )}
            >
              {/* Selected indicator */}
              {isSelected && (
                <div className="absolute top-2 right-2">
                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary">
                    <Check className="h-3 w-3 text-white" />
                  </div>
                </div>
              )}

              {/* Icon and Title */}
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                    isSelected ? "bg-primary/10" : "bg-muted",
                    option.type === "crisis" && "bg-destructive/10"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-5 w-5",
                      isSelected
                        ? "text-primary"
                        : option.type === "crisis"
                          ? "text-destructive"
                          : "text-muted-foreground"
                    )}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Text className="font-semibold">{option.name}</Text>
                    {option.badge && (
                      <Badge variant="secondary" className="text-[10px]">
                        {option.badge}
                      </Badge>
                    )}
                  </div>
                  <Text size="xs" muted className="mt-0.5 line-clamp-2">
                    {option.description}
                  </Text>
                </div>
              </div>

              {/* Sections preview */}
              <div className="mt-3 flex flex-wrap gap-1">
                {option.sections.slice(0, 4).map((section) => (
                  <Badge
                    key={section}
                    variant="outline"
                    className="text-[10px] font-normal"
                  >
                    {section}
                  </Badge>
                ))}
                {option.sections.length > 4 && (
                  <Badge variant="outline" className="text-[10px] font-normal">
                    +{option.sections.length - 4} more
                  </Badge>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// Compact version for display (not selection)
export function NoteTypeBadge({
  type,
  className,
}: {
  type: NoteType;
  className?: string;
}) {
  const option = NOTE_TYPE_OPTIONS.find((o) => o.type === type);
  if (!option) return null;

  const Icon = option.icon;

  return (
    <Badge
      variant="secondary"
      className={cn(
        "gap-1.5",
        type === "crisis" && "bg-destructive/10 text-destructive",
        type === "intake" && "bg-blue-50 text-blue-700",
        className
      )}
    >
      <Icon className="h-3 w-3" />
      {option.name}
    </Badge>
  );
}
