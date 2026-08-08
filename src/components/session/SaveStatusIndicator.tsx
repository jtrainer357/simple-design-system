"use client";

import * as React from "react";
import { Check, AlertCircle, Loader2, Cloud } from "lucide-react";
import { cn } from "@/design-system/lib/utils";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

interface SaveStatusIndicatorProps {
  status: SaveStatus;
  lastSavedAt?: Date | null;
  error?: string | null;
  className?: string;
}

export function SaveStatusIndicator({
  status,
  lastSavedAt,
  error,
  className,
}: SaveStatusIndicatorProps) {
  const formatLastSaved = (date: Date) => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);

    if (diffSecs < 10) return "Just now";
    if (diffSecs < 60) return `${diffSecs}s ago`;
    if (diffMins < 60) return `${diffMins}m ago`;
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 text-sm transition-all",
        className
      )}
    >
      {status === "idle" && (
        <>
          <Cloud className="h-4 w-4 text-muted-foreground" />
          <span className="text-muted-foreground">Draft</span>
        </>
      )}

      {status === "saving" && (
        <>
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          <span className="text-muted-foreground">Saving...</span>
        </>
      )}

      {status === "saved" && (
        <>
          <Check className="h-4 w-4 text-green-600" />
          <span className="text-green-600">
            Saved{lastSavedAt ? ` ${formatLastSaved(lastSavedAt)}` : ""}
          </span>
        </>
      )}

      {status === "error" && (
        <div className="flex items-center gap-1.5">
          <AlertCircle className="h-4 w-4 text-destructive" />
          <span className="text-destructive">Save failed</span>
          {error && (
            <span className="text-xs text-muted-foreground">({error})</span>
          )}
        </div>
      )}
    </div>
  );
}

// Hook for managing auto-save with debounce
interface UseAutoSaveOptions {
  data: unknown;
  onSave: (data: unknown) => Promise<void>;
  debounceMs?: number;
  enabled?: boolean;
}

export function useAutoSave({
  data,
  onSave,
  debounceMs = 30000, // 30 seconds default
  enabled = true,
}: UseAutoSaveOptions) {
  const [status, setStatus] = React.useState<SaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = React.useState<Date | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const timeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const lastDataRef = React.useRef<string>("");
  const isMountedRef = React.useRef(true);

  // Cleanup on unmount
  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  // Debounced auto-save effect
  React.useEffect(() => {
    if (!enabled) return;

    const currentData = JSON.stringify(data);

    // Skip if data hasn't changed
    if (currentData === lastDataRef.current) return;

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set new timeout for auto-save
    timeoutRef.current = setTimeout(async () => {
      if (!isMountedRef.current) return;

      try {
        setStatus("saving");
        setError(null);
        await onSave(data);

        if (isMountedRef.current) {
          lastDataRef.current = currentData;
          setLastSavedAt(new Date());
          setStatus("saved");
        }
      } catch (err) {
        if (isMountedRef.current) {
          setError(err instanceof Error ? err.message : "Unknown error");
          setStatus("error");
        }
      }
    }, debounceMs);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [data, enabled, debounceMs, onSave]);

  // Manual save function
  const saveNow = React.useCallback(async () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    try {
      setStatus("saving");
      setError(null);
      await onSave(data);

      if (isMountedRef.current) {
        lastDataRef.current = JSON.stringify(data);
        setLastSavedAt(new Date());
        setStatus("saved");
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(err instanceof Error ? err.message : "Unknown error");
        setStatus("error");
      }
    }
  }, [data, onSave]);

  return {
    status,
    lastSavedAt,
    error,
    saveNow,
  };
}
