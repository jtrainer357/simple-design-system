"use client";

import * as React from "react";
import { Clock, ChevronDown, Check } from "lucide-react";
import { Button } from "@/design-system/components/ui/button";
import { Badge } from "@/design-system/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/design-system/components/ui/dropdown-menu";
import { cn } from "@/design-system/lib/utils";
import {
  formatDuration,
  suggestCPTCode,
  CPT_CODES,
  type CPTCode,
  type NoteType,
} from "@/src/lib/session/types";

interface SessionTimerProps {
  isRunning: boolean;
  noteType: NoteType;
  onCPTChange?: (code: CPTCode, isOverride: boolean) => void;
  className?: string;
}

export function SessionTimer({
  isRunning,
  noteType,
  onCPTChange,
  className,
}: SessionTimerProps) {
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const [selectedCPT, setSelectedCPT] = React.useState<CPTCode | null>(null);
  const [isOverride, setIsOverride] = React.useState(false);
  const startTimeRef = React.useRef<number | null>(null);
  const intervalRef = React.useRef<NodeJS.Timeout | null>(null);

  // Start/stop timer based on isRunning
  React.useEffect(() => {
    if (isRunning) {
      startTimeRef.current = Date.now() - elapsedSeconds * 1000;
      intervalRef.current = setInterval(() => {
        if (startTimeRef.current) {
          const now = Date.now();
          const elapsed = Math.floor((now - startTimeRef.current) / 1000);
          setElapsedSeconds(elapsed);
        }
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRunning]);

  // Calculate suggested CPT based on duration
  const durationMinutes = Math.floor(elapsedSeconds / 60);
  const suggestedCPT = suggestCPTCode(durationMinutes, noteType);

  // Update CPT when suggestion changes (unless manually overridden)
  React.useEffect(() => {
    if (!isOverride && suggestedCPT !== selectedCPT) {
      setSelectedCPT(suggestedCPT);
      onCPTChange?.(suggestedCPT, false);
    }
  }, [suggestedCPT, isOverride, selectedCPT, onCPTChange]);

  const handleCPTSelect = (code: CPTCode) => {
    setSelectedCPT(code);
    const isManualOverride = code !== suggestedCPT;
    setIsOverride(isManualOverride);
    onCPTChange?.(code, isManualOverride);
  };

  const currentCPT = selectedCPT || suggestedCPT;
  const cptInfo = CPT_CODES[currentCPT];

  return (
    <div className={cn("flex items-center gap-4", className)}>
      {/* Timer Display */}
      <div
        className={cn(
          "flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-2xl font-bold tabular-nums transition-colors",
          isRunning
            ? "bg-accent-coral/10 text-accent-coral"
            : "bg-muted text-muted-foreground"
        )}
      >
        <Clock className={cn("h-5 w-5", isRunning && "animate-pulse")} />
        <span>{formatDuration(elapsedSeconds)}</span>
      </div>

      {/* CPT Code Badge with Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className={cn(
              "gap-2 font-medium",
              isOverride && "border-amber-500 bg-amber-50 text-amber-700"
            )}
          >
            <Badge
              variant="secondary"
              className={cn(
                "font-mono",
                isOverride ? "bg-amber-100" : "bg-teal-100 text-teal-700"
              )}
            >
              {currentCPT}
            </Badge>
            <span className="hidden sm:inline">{cptInfo.duration}</span>
            <ChevronDown className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80">
          <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
            Select CPT Code
          </div>
          {Object.values(CPT_CODES).map((cpt) => (
            <DropdownMenuItem
              key={cpt.code}
              onClick={() => handleCPTSelect(cpt.code)}
              className="flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Badge
                  variant="outline"
                  className={cn(
                    "font-mono",
                    currentCPT === cpt.code && "bg-primary/10 border-primary"
                  )}
                >
                  {cpt.code}
                </Badge>
                <div>
                  <div className="text-sm font-medium">{cpt.description}</div>
                  <div className="text-xs text-muted-foreground">
                    {cpt.duration} • ${cpt.fee}
                  </div>
                </div>
              </div>
              {currentCPT === cpt.code && (
                <Check className="h-4 w-4 text-primary" />
              )}
            </DropdownMenuItem>
          ))}
          {isOverride && (
            <div className="border-t mt-1 pt-1">
              <DropdownMenuItem
                onClick={() => handleCPTSelect(suggestedCPT)}
                className="text-xs text-muted-foreground cursor-pointer"
              >
                Reset to suggested ({suggestedCPT})
              </DropdownMenuItem>
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Override indicator */}
      {isOverride && (
        <Badge variant="outline" className="border-amber-500 text-amber-600 text-xs">
          Manual Override
        </Badge>
      )}
    </div>
  );
}

// Hook for managing session timer state
export function useSessionTimer() {
  const [isRunning, setIsRunning] = React.useState(false);
  const [startTime, setStartTime] = React.useState<Date | null>(null);
  const [endTime, setEndTime] = React.useState<Date | null>(null);

  const start = React.useCallback(() => {
    setStartTime(new Date());
    setEndTime(null);
    setIsRunning(true);
  }, []);

  const stop = React.useCallback(() => {
    setEndTime(new Date());
    setIsRunning(false);
  }, []);

  const reset = React.useCallback(() => {
    setStartTime(null);
    setEndTime(null);
    setIsRunning(false);
  }, []);

  const totalMinutes = React.useMemo(() => {
    if (!startTime) return 0;
    const end = endTime || new Date();
    return Math.floor((end.getTime() - startTime.getTime()) / (1000 * 60));
  }, [startTime, endTime]);

  return {
    isRunning,
    startTime,
    endTime,
    totalMinutes,
    start,
    stop,
    reset,
  };
}
