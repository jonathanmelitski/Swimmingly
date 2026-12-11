"use client";

import {
  ChevronRightIcon,
  LightbulbIcon,
  LoaderCircleIcon,
  PauseIcon,
  PlayIcon,
  RefreshCwIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Finding, Suggestion } from "@/lib/smart-swimmer";
import { blockName, stepNotation } from "@/lib/workout/format";
import type { WorkoutContent } from "@/lib/workout/schema";
import { cn } from "@/lib/utils";
import { findSelected, type Selection } from "../selection";
import { ChangePreview } from "./change-preview";
import type { CheckTarget } from "@/lib/smart-swimmer-input";
import type { ShownFinding, SmartSwimmer } from "./use-smart-swimmer";

const FIELD_LABELS = { displayName: "Name", aim: "Aim", notes: "Notes" } as const;

export function SmartSwimmerPanel({
  smart,
  content,
  onSelect,
  onOpenSuggestion,
}: {
  smart: SmartSwimmer;
  content: WorkoutContent;
  onSelect: (s: Selection) => void;
  onOpenSuggestion: (s: Suggestion) => void;
}) {
  const { paused, pending, errors, invalidReason, hasResults } = smart;
  const warnings = smart.findings.filter((f) => f.kind === "warning");
  const insights = smart.findings.filter((f) => f.kind === "insight");
  const firstCheck = !hasResults && pending.length > 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-4">
        <div className="grid min-w-0">
          <h2 className="truncate font-heading text-lg leading-tight font-semibold">Smart Swimmer</h2>
          <Status smart={smart} content={content} />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!paused && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="icon-sm" variant="ghost" aria-label="Check again" onClick={smart.recheck} disabled={!!invalidReason}>
                  <RefreshCwIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Check again</TooltipContent>
            </Tooltip>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={paused ? "Resume checking" : "Pause checking"}
                aria-pressed={paused}
                onClick={() => smart.setPaused(!paused)}
              >
                {paused ? <PlayIcon /> : <PauseIcon />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{paused ? "Resume checking" : "Pause checking"}</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 py-5">
        {paused && !hasResults && (
          <div className="grid gap-4">
            <p className="text-sm text-muted-foreground">
              Smart Swimmer reads your workout like a coach would while you edit, and checks it against your aims:
              whether each set will do what you meant, and where it might be harder than you intended. It only
              suggests. The sets stay yours.
            </p>
            <Button className="w-fit" onClick={() => smart.setPaused(false)}>
              Turn on Smart Swimmer
            </Button>
          </div>
        )}

        {invalidReason && !paused && <p className="text-sm text-muted-foreground">{invalidReason} to check this workout.</p>}

        {errors.length > 0 && (
          <div className="grid gap-1.5">
            {errors.map((e) => (
              <p key={e.target} className="text-sm text-destructive">
                {checkLabel(content, e.target)}: {e.error}
              </p>
            ))}
            <Button size="sm" variant="outline" className="w-fit" onClick={smart.retry}>
              Try again
            </Button>
          </div>
        )}

        {firstCheck && (
          <div className="grid gap-3" aria-busy="true" aria-label="Checking workout">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        )}

        {hasResults && (
          <>
            {smart.read && (
              <section className={cn("grid gap-1.5 transition-opacity", smart.readOutdated && "opacity-50")}>
                <h3 className="text-sm font-medium">What this workout trains</h3>
                <p className="text-sm">{smart.read}</p>
              </section>
            )}

            <FindingList
              title="Warnings"
              empty={pending.length ? "Checking…" : "Nothing here looks likely to work against your aims."}
              findings={warnings}
              icon={<TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />}
              content={content}
              onSelect={onSelect}
              onApplyChange={smart.applyChange}
            />
            <FindingList
              title="Insights"
              findings={insights}
              icon={<LightbulbIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
              content={content}
              onSelect={onSelect}
              onApplyChange={smart.applyChange}
            />

            {smart.suggestions.length > 0 && (
              <section className="grid gap-2">
                <h3 className="text-sm font-medium">Suggested wording</h3>
                <ul className="-mx-2 grid">
                  {smart.suggestions.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => onOpenSuggestion(s)}
                        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {FIELD_LABELS[s.field]} <span className="text-muted-foreground">for {targetLabel(content, s.target)}</span>
                        </span>
                        <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Status({ smart, content }: { smart: SmartSwimmer; content: WorkoutContent }) {
  const { paused, pending, errors, invalidReason, hasResults } = smart;
  let text: React.ReactNode;
  if (paused) text = "Paused";
  else if (invalidReason) text = "Waiting for a valid workout";
  else if (pending.length > 0)
    text = (
      <>
        <LoaderCircleIcon className="size-3 shrink-0 animate-spin" />
        <span className="truncate">
          Checking {pending.length === 1 ? checkLabel(content, pending[0]) : `${pending.length} parts`}
        </span>
      </>
    );
  else if (errors.length > 0) text = "Some parts couldn’t be checked";
  else if (hasResults) text = "Up to date";
  else return null;
  return <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">{text}</span>;
}

function checkLabel(content: WorkoutContent, target: CheckTarget): string {
  return target === "workout" ? "the whole workout" : targetLabel(content, target);
}

function FindingList({
  title,
  empty,
  findings,
  icon,
  content,
  onSelect,
  onApplyChange,
}: {
  title: string;
  empty?: string;
  findings: ShownFinding[];
  icon: React.ReactNode;
  content: WorkoutContent;
  onSelect: (s: Selection) => void;
  onApplyChange: (f: Finding) => void;
}) {
  if (findings.length === 0 && !empty) return null;
  return (
    <section className="grid gap-2">
      <h3 className="text-sm font-medium">{title}</h3>
      {findings.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="grid gap-3">
          {findings.map((f) => (
            <li key={f.id} className={cn("flex gap-2.5 rounded-lg border bg-card p-3 transition-opacity", f.outdated && "opacity-50")}>
              {icon}
              <div className="grid min-w-0 gap-1">
                <p className="text-sm font-medium">{f.title}</p>
                {f.outdated && (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <LoaderCircleIcon className="size-3 animate-spin" />
                    Rechecking
                  </span>
                )}
                <p className="text-sm text-muted-foreground">{f.detail}</p>
                {f.change && (
                  <div className="pt-1.5">
                    <ChangePreview
                      change={f.change}
                      onApply={() => onApplyChange(f)}
                      disabledReason={f.outdated || !f.changeCurrent ? "Waiting for the re-check" : undefined}
                    />
                  </div>
                )}
                {f.target && f.target !== "workout" && (
                  <button
                    type="button"
                    onClick={() => onSelect(f.target!)}
                    className="w-fit truncate text-xs text-primary hover:underline"
                  >
                    {targetLabel(content, f.target)}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function targetLabel(content: WorkoutContent, target: Selection): string {
  const item = findSelected(content, target);
  switch (item.kind) {
    case "workout":
      return "the workout";
    case "warmup":
      return "Warm-up";
    case "cooldown":
      return "Cool-down";
    case "block":
      return blockName(item.block, item.blockIndex);
    case "step": {
      const n = stepNotation(item.step);
      const what = item.step.purpose === "recovery" ? `Rest ${n.figure ?? ""}`.trim() : [n.figure, n.text].filter(Boolean).join(" ");
      return `${blockName(item.block, item.blockIndex)}: ${what || "Swim"}`;
    }
  }
}
