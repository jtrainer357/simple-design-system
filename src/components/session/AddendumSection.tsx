"use client";

import * as React from "react";
import { Plus, Save, X, Clock, User } from "lucide-react";
import { Button } from "@/design-system/components/ui/button";
import { Card } from "@/design-system/components/ui/card";
import { Badge } from "@/design-system/components/ui/badge";
import { Heading, Text } from "@/design-system/components/ui/typography";
import { cn } from "@/design-system/lib/utils";
import type { SessionAddendum, CreateAddendumInput } from "@/src/lib/session/types";

interface AddendumSectionProps {
  sessionId: string;
  addendums: SessionAddendum[];
  currentUserId: string;
  currentUserName: string;
  onAddAddendum: (input: CreateAddendumInput) => Promise<void>;
  className?: string;
}

export function AddendumSection({
  sessionId,
  addendums,
  currentUserId,
  currentUserName,
  onAddAddendum,
  className,
}: AddendumSectionProps) {
  const [isAdding, setIsAdding] = React.useState(false);
  const [content, setContent] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async () => {
    if (!content.trim()) return;

    try {
      setIsLoading(true);
      setError(null);
      await onAddAddendum({
        session_id: sessionId,
        author_id: currentUserId,
        author_name: currentUserName,
        content: content.trim(),
      });
      setContent("");
      setIsAdding(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save addendum");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setContent("");
    setIsAdding(false);
    setError(null);
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <Heading level={5} className="text-base">
          Addendums
        </Heading>
        {!isAdding && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsAdding(true)}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            Add Addendum
          </Button>
        )}
      </div>

      {/* Add Addendum Form */}
      {isAdding && (
        <Card className="p-4 border-primary/50">
          <div className="flex items-center gap-2 mb-3">
            <Badge variant="secondary" className="gap-1.5">
              <User className="h-3 w-3" />
              {currentUserName}
            </Badge>
            <Text size="xs" muted>
              {new Date().toLocaleString("en-US", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </Text>
          </div>

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Enter addendum text..."
            rows={4}
            className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none mb-3"
            autoFocus
          />

          {error && (
            <Text size="sm" className="text-destructive mb-3">
              {error}
            </Text>
          )}

          <div className="flex items-center justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCancel}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={!content.trim() || isLoading}
              className="gap-2"
            >
              {isLoading ? (
                <>
                  <span className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  Save Addendum
                </>
              )}
            </Button>
          </div>
        </Card>
      )}

      {/* Existing Addendums */}
      {addendums.length > 0 ? (
        <div className="space-y-3">
          {addendums.map((addendum) => (
            <Card key={addendum.id} className="p-4 bg-muted/30">
              {/* Header */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Text size="sm" className="font-semibold">
                    Addendum
                  </Text>
                  <Text size="xs" muted className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {new Date(addendum.created_at).toLocaleString("en-US", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </Text>
                </div>
                <Text size="xs" muted className="flex items-center gap-1">
                  <User className="h-3 w-3" />
                  {addendum.author_name}
                </Text>
              </div>

              {/* Content */}
              <Text size="sm" className="whitespace-pre-wrap">
                {addendum.content}
              </Text>
            </Card>
          ))}
        </div>
      ) : (
        !isAdding && (
          <Card className="p-6 border-dashed">
            <Text size="sm" muted className="text-center">
              No addendums have been added to this note.
            </Text>
          </Card>
        )
      )}
    </div>
  );
}
