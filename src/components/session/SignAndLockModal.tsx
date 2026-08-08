"use client";

import * as React from "react";
import { PenLine, AlertTriangle, X } from "lucide-react";
import { Button } from "@/design-system/components/ui/button";
import { Card } from "@/design-system/components/ui/card";
import { Heading, Text } from "@/design-system/components/ui/typography";
import { cn } from "@/design-system/lib/utils";

interface SignAndLockModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  providerName: string;
  providerCredentials?: string;
  isLateEntry?: boolean;
  isLoading?: boolean;
}

export function SignAndLockModal({
  isOpen,
  onClose,
  onConfirm,
  providerName,
  providerCredentials,
  isLateEntry = false,
  isLoading = false,
}: SignAndLockModalProps) {
  const [error, setError] = React.useState<string | null>(null);

  const handleConfirm = async () => {
    try {
      setError(null);
      await onConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign note");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <Card className="relative z-10 w-full max-w-md mx-4 p-6 shadow-xl">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 h-8 w-8 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Icon */}
        <div className="flex justify-center mb-4">
          <div className="h-12 w-12 rounded-full bg-accent-coral/10 flex items-center justify-center">
            <PenLine className="h-6 w-6 text-accent-coral" />
          </div>
        </div>

        {/* Title */}
        <Heading level={4} className="text-center mb-2">
          Sign & Lock Note
        </Heading>

        {/* Late entry warning */}
        {isLateEntry && (
          <Card className="mb-4 p-3 bg-amber-50 border-amber-200">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
              <Text size="sm" className="text-amber-800">
                This note will be marked as a <strong>Late Entry</strong> because
                it is being signed more than 24 hours after the session date.
              </Text>
            </div>
          </Card>
        )}

        {/* Message */}
        <Text className="text-center text-muted-foreground mb-6">
          By signing, you confirm this note is accurate and complete.{" "}
          <strong>Signed notes cannot be edited</strong> — only addendums can be
          added.
        </Text>

        {/* Signature preview */}
        <Card className="mb-6 p-4 bg-muted/30">
          <Text size="sm" muted className="mb-1">
            E-Signature Preview:
          </Text>
          <Text className="font-medium">
            Electronically signed by {providerName}
            {providerCredentials && `, ${providerCredentials}`}
          </Text>
          <Text size="sm" muted className="mt-1">
            {new Date().toLocaleString("en-US", {
              dateStyle: "long",
              timeStyle: "short",
            })}
          </Text>
        </Card>

        {/* Error message */}
        {error && (
          <Card className="mb-4 p-3 bg-destructive/10 border-destructive/20">
            <Text size="sm" className="text-destructive">
              {error}
            </Text>
          </Card>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
            className="flex-1"
          >
            Continue Editing
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={isLoading}
            className="flex-1 bg-accent-coral hover:bg-accent-coral/90"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Signing...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <PenLine className="h-4 w-4" />
                Sign & Lock
              </span>
            )}
          </Button>
        </div>
      </Card>
    </div>
  );
}
