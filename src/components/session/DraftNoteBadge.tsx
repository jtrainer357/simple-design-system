"use client";

import * as React from "react";
import { FileText, AlertCircle, Clock } from "lucide-react";
import { Badge } from "@/design-system/components/ui/badge";
import { Card } from "@/design-system/components/ui/card";
import { Text } from "@/design-system/components/ui/typography";
import { cn } from "@/design-system/lib/utils";
import type { SessionDraft } from "@/src/lib/session/types";
import { calculateWarningLevel } from "@/src/lib/session/types";

interface DraftNoteBadgeProps {
  drafts: SessionDraft[];
  onClick?: (draft: SessionDraft) => void;
  className?: string;
}

export function DraftNoteBadge({
  drafts,
  onClick,
  className,
}: DraftNoteBadgeProps) {
  if (drafts.length === 0) return null;

  // Show the most urgent draft
  const urgentDraft = drafts.reduce((most, current) => {
    if (current.days_since_session > most.days_since_session) {
      return current;
    }
    return most;
  }, drafts[0]);

  const warningLevel = calculateWarningLevel(urgentDraft.days_since_session);

  return (
    <button
      onClick={() => onClick?.(urgentDraft)}
      className={cn(
        "flex items-center gap-2 rounded-lg px-3 py-2 text-left transition-all hover:scale-[1.02]",
        warningLevel === "none" && "bg-amber-50 text-amber-700 hover:bg-amber-100",
        warningLevel === "low" && "bg-amber-100 text-amber-800 hover:bg-amber-200",
        warningLevel === "medium" && "bg-orange-100 text-orange-800 hover:bg-orange-200",
        warningLevel === "high" && "bg-red-100 text-red-800 hover:bg-red-200 animate-pulse",
        className
      )}
    >
      <FileText className="h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium">
            {drafts.length === 1 ? "Unsigned note" : `${drafts.length} unsigned notes`}
          </span>
          {warningLevel !== "none" && (
            <AlertCircle className="h-3.5 w-3.5" />
          )}
        </div>
        <span className="text-xs opacity-80">
          From{" "}
          {new Date(urgentDraft.session.session_date).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })}
          {urgentDraft.days_since_session > 0 && (
            <span className="ml-1">
              ({urgentDraft.days_since_session}d ago)
            </span>
          )}
        </span>
      </div>
    </button>
  );
}

// Compact inline badge version
export function DraftNoteBadgeCompact({
  count,
  oldestDays,
  onClick,
  className,
}: {
  count: number;
  oldestDays: number;
  onClick?: () => void;
  className?: string;
}) {
  if (count === 0) return null;

  const warningLevel = calculateWarningLevel(oldestDays);

  return (
    <Badge
      onClick={onClick}
      className={cn(
        "cursor-pointer gap-1.5 transition-all hover:scale-105",
        warningLevel === "none" && "bg-amber-100 text-amber-700 hover:bg-amber-200",
        warningLevel === "low" && "bg-amber-200 text-amber-800 hover:bg-amber-300",
        warningLevel === "medium" && "bg-orange-200 text-orange-800 hover:bg-orange-300",
        warningLevel === "high" && "bg-red-200 text-red-800 hover:bg-red-300",
        className
      )}
    >
      <FileText className="h-3 w-3" />
      {count} unsigned
      {oldestDays > 0 && <span className="opacity-75">({oldestDays}d)</span>}
    </Badge>
  );
}

// Card version for patient overview
export function UnsignedNoteCard({
  draft,
  onClick,
  className,
}: {
  draft: SessionDraft;
  onClick?: () => void;
  className?: string;
}) {
  const warningLevel = draft.warning_level;

  return (
    <Card
      onClick={onClick}
      className={cn(
        "cursor-pointer p-3 transition-all hover:shadow-md",
        warningLevel === "none" && "border-amber-200 bg-amber-50/50",
        warningLevel === "low" && "border-amber-300 bg-amber-100/50",
        warningLevel === "medium" && "border-orange-300 bg-orange-100/50",
        warningLevel === "high" && "border-red-300 bg-red-100/50",
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
              warningLevel === "none" && "bg-amber-100",
              warningLevel === "low" && "bg-amber-200",
              warningLevel === "medium" && "bg-orange-200",
              warningLevel === "high" && "bg-red-200"
            )}
          >
            <FileText
              className={cn(
                "h-4 w-4",
                warningLevel === "none" && "text-amber-600",
                warningLevel === "low" && "text-amber-700",
                warningLevel === "medium" && "text-orange-700",
                warningLevel === "high" && "text-red-700"
              )}
            />
          </div>
          <div>
            <Text className="font-medium">Unsigned Note</Text>
            <Text size="xs" muted className="flex items-center gap-1 mt-0.5">
              <Clock className="h-3 w-3" />
              {new Date(draft.session.session_date).toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
              {draft.days_since_session > 0 && (
                <span>• {draft.days_since_session} days ago</span>
              )}
            </Text>
          </div>
        </div>

        {warningLevel !== "none" && (
          <Badge
            variant="outline"
            className={cn(
              "text-xs",
              warningLevel === "low" && "border-amber-400 text-amber-700",
              warningLevel === "medium" && "border-orange-400 text-orange-700",
              warningLevel === "high" && "border-red-400 text-red-700"
            )}
          >
            {warningLevel === "high" ? "Urgent" : warningLevel === "medium" ? "Overdue" : "Pending"}
          </Badge>
        )}
      </div>
    </Card>
  );
}
