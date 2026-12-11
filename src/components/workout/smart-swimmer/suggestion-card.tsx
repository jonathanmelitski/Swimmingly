"use client";

import { CheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Suggestion, SuggestionField } from "@/lib/smart-swimmer";

/** Inline suggestions for the selected item, keyed by the field each would replace and rendered under it. */
export type FieldSuggestions = Partial<Record<SuggestionField, React.ReactNode>>;

export const suggestionSummary = (s: FieldSuggestions | undefined) =>
  s && Object.keys(s).length > 0 ? ["Suggestion"] : [];

export function SuggestionCard({
  suggestion,
  onApply,
  onDismiss,
}: {
  suggestion: Suggestion;
  onApply: (s: Suggestion) => void;
  onDismiss: (s: Suggestion) => void;
}) {
  return (
    <div className="grid gap-2 rounded-lg border border-dashed border-primary/40 bg-accent/60 p-3" role="note" aria-label="Smart Swimmer suggestion">
      <span className="text-xs font-medium text-primary">Smart Swimmer suggests</span>
      <p className="text-sm whitespace-pre-wrap">{suggestion.value}</p>
      <p className="text-xs text-muted-foreground">{suggestion.reason}</p>
      <div className="flex gap-1.5 pt-0.5">
        <Button size="sm" variant="outline" onClick={() => onApply(suggestion)}>
          <CheckIcon data-icon="inline-start" />
          {suggestion.original ? "Replace" : "Use this"}
        </Button>
        <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => onDismiss(suggestion)}>
          Dismiss
        </Button>
      </div>
    </div>
  );
}
