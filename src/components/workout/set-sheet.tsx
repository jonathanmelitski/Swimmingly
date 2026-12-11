"use client";

import { Fragment } from "react";
import { ArrowDownIcon, ArrowUpIcon, CopyIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  blockName,
  blockTotals,
  describeAlert,
  EQUIPMENT_LABELS,
  formatDuration,
  LOCATION_LABELS,
  stepNotation,
  workoutTotals,
} from "@/lib/workout/format";
import type { IntervalBlock, Purpose, WorkoutContent, WorkoutStep } from "@/lib/workout/schema";
import { cn } from "@/lib/utils";
import { SHORTCUTS, type ItemActions } from "./item-actions";
import { blockSelection, stepSelection, type Selection } from "./selection";

const RAIL = { warmup: "bg-sun", work: "bg-work", rest: "bg-shallow", cooldown: "bg-dusk" } as const;

const focusRing = "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export function SetSheet({
  content,
  selection,
  actionsFor,
  onSelect,
  onAddWarmup,
  onAddCooldown,
  onAddBlock,
  onAddStep,
  insightsFor,
}: {
  content: WorkoutContent;
  selection: Selection;
  actionsFor: (s: Selection) => ItemActions | undefined;
  onSelect: (s: Selection) => void;
  onAddWarmup: () => void;
  onAddCooldown: () => void;
  onAddBlock: () => void;
  onAddStep: (blockId: string, purpose: Purpose) => void;
  /** Smart Swimmer insight boxes to show beside an item, if any. */
  insightsFor: (s: Selection) => React.ReactNode;
}) {
  const unit = content.distanceUnit;
  const totals = workoutTotals(content);
  const partlyTimed = totals.hasUntimedSteps && totals.seconds > 0;
  const where =
    content.location === "pool" && content.poolLength
      ? `${content.poolLength} ${unit} pool`
      : LOCATION_LABELS[content.location];

  return (
    <div data-set-sheet className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 md:px-8">
      <button
        type="button"
        data-selection="workout"
        aria-pressed={selection === "workout"}
        onClick={() => onSelect("workout")}
        className={cn(
          "-mx-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-muted/70",
          focusRing,
          selection === "workout" && "bg-muted/70",
        )}
      >
        <h1 className="font-heading text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          {content.displayName || "Untitled workout"}
        </h1>
        <div className="mt-4 flex flex-wrap items-end gap-x-10 gap-y-3">
          <Stat label="Distance" value={totals.distance.toLocaleString("en-US")} unit={unit} />
          <Stat
            label={partlyTimed ? "Timed sets" : "Time"}
            value={totals.seconds > 0 ? formatDuration(totals.seconds) : "—"}
            unit={partlyTimed ? "+" : undefined}
          />
          <span className="pb-1 text-sm text-muted-foreground">{where}</span>
        </div>
        {content.aim && <p className="mt-3 max-w-prose text-sm font-medium">{content.aim}</p>}
        {content.notes && <p className="mt-3 max-w-prose text-sm whitespace-pre-line text-muted-foreground">{content.notes}</p>}
      </button>
      {insightsFor("workout")}

      {content.warmup ? (
        <SingleStepCard title="Warm-up">
          <StepRow
            step={content.warmup}
            rail={RAIL.warmup}
            id="warmup"
            selection={selection}
            actions={actionsFor("warmup")!}
            onSelect={onSelect}
          />
          {insightsFor("warmup")}
        </SingleStepCard>
      ) : (
        <AddButton onClick={onAddWarmup}>Click to add warm-up</AddButton>
      )}

      <section aria-labelledby="main-set" className="flex flex-col gap-3">
        <h2 id="main-set" className="font-heading text-sm font-semibold text-muted-foreground">
          Main set
        </h2>
        {content.blocks.map((block, i) => (
          <BlockCard
            key={block.id}
            block={block}
            index={i}
            unit={unit}
            selection={selection}
            actions={actionsFor(blockSelection(block.id))!}
            onSelect={onSelect}
            onAddStep={(purpose) => onAddStep(block.id, purpose)}
            insights={insightsFor(blockSelection(block.id))}
          >
            {block.steps.map((step) => (
              <Fragment key={step.id}>
                <StepRow
                  step={step}
                  rail={step.purpose === "work" ? RAIL.work : RAIL.rest}
                  isRest={step.purpose === "recovery"}
                  id={stepSelection(step.id)}
                  selection={selection}
                  actions={actionsFor(stepSelection(step.id))!}
                  onSelect={onSelect}
                />
                {insightsFor(stepSelection(step.id))}
              </Fragment>
            ))}
          </BlockCard>
        ))}
        <AddButton onClick={onAddBlock}>
          {content.blocks.length === 0 ? "Click to add your first set" : "Click to add another set"}
        </AddButton>
      </section>

      {content.cooldown ? (
        <SingleStepCard title="Cool-down">
          <StepRow
            step={content.cooldown}
            rail={RAIL.cooldown}
            id="cooldown"
            selection={selection}
            actions={actionsFor("cooldown")!}
            onSelect={onSelect}
          />
          {insightsFor("cooldown")}
        </SingleStepCard>
      ) : (
        <AddButton onClick={onAddCooldown}>Click to add cool-down</AddButton>
      )}
    </div>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="flex flex-col">
      <span className="figures text-4xl leading-none font-semibold sm:text-5xl">
        {value}
        {unit && <span className="ml-1 text-xl font-medium text-muted-foreground sm:text-2xl">{unit}</span>}
      </span>
      <span className="mt-1.5 text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

function SingleStepCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="rounded-xl border bg-card px-1.5 pt-2 pb-1.5 has-[[aria-pressed=true]]:border-primary/50">
      <h2 className="px-2.5 pb-0.5 font-heading text-sm font-semibold text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

function BlockCard({
  block,
  index,
  unit,
  selection,
  actions,
  onSelect,
  onAddStep,
  insights,
  children,
}: {
  block: IntervalBlock;
  index: number;
  unit: string;
  selection: Selection;
  actions: ItemActions;
  onSelect: (s: Selection) => void;
  onAddStep: (purpose: Purpose) => void;
  insights: React.ReactNode;
  children: React.ReactNode;
}) {
  const id = blockSelection(block.id);
  const selected = selection === id;
  const workingHere = selected || block.steps.some((s) => selection === stepSelection(s.id));
  const totals = blockTotals(block);

  return (
    <section
      aria-label={blockName(block, index)}
      className={cn("group/card rounded-xl border bg-card", workingHere && "border-primary/50")}
    >
      <div className="group/row relative">
        <button
          type="button"
          data-selection={id}
          aria-pressed={selected}
          onClick={() => onSelect(id)}
          className={cn(
            "flex w-full items-baseline gap-3 rounded-t-xl px-4 pt-3 pb-1.5 text-left transition-colors hover:bg-muted/60 focus-visible:ring-inset",
            focusRing,
            selected && "bg-accent/70",
          )}
        >
          <span className="figures w-12 shrink-0 text-3xl leading-none font-semibold text-primary">
            {block.iterations}
            <span className="text-xl">×</span>
          </span>
          <span className="grid min-w-0 flex-1">
            <h3 className="truncate font-heading text-lg font-semibold">{blockName(block, index)}</h3>
            {block.aim && <span className="text-sm text-muted-foreground">{block.aim}</span>}
          </span>
          <span className="figures flex shrink-0 gap-4 text-base text-muted-foreground">
            {totals.distance > 0 && <span>{`${totals.distance.toLocaleString("en-US")} ${unit}`}</span>}
            {totals.seconds > 0 && <span>{`${formatDuration(totals.seconds)}${totals.hasUntimedSteps ? "+" : ""}`}</span>}
          </span>
        </button>
        <HoverToolbar actions={actions} pinned={selected} />
      </div>
      <div className="px-1.5 pb-1.5 empty:hidden">{insights}</div>

      <div className="flex flex-col gap-0.5 px-1.5 pb-1.5">{children}</div>

      <div
        className={cn(
          "hidden gap-1 border-t border-dashed px-3 py-1.5 group-focus-within/card:flex group-hover/card:flex",
          workingHere && "flex",
        )}
      >
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => onAddStep("work")}>
          <PlusIcon data-icon="inline-start" />
          Add swim
        </Button>
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => onAddStep("recovery")}>
          <PlusIcon data-icon="inline-start" />
          Add rest
        </Button>
      </div>
    </section>
  );
}

function StepRow({
  step,
  rail,
  isRest = false,
  id,
  selection,
  actions,
  onSelect,
}: {
  step: WorkoutStep;
  rail: string;
  isRest?: boolean;
  id: Selection;
  selection: Selection;
  actions: ItemActions;
  onSelect: (s: Selection) => void;
}) {
  const selected = selection === id;
  const notation = stepNotation(step);
  const text = notation.text || (isRest ? "Rest" : "");
  const details = [
    ...(step.equipment ?? []).map((e) => EQUIPMENT_LABELS[e]),
    ...(step.alert ? [describeAlert(step.alert)] : []),
  ];

  return (
    <div className="group/row relative">
      <button
        type="button"
        data-selection={id}
        aria-pressed={selected}
        onClick={() => onSelect(id)}
        className={cn(
          "flex w-full items-stretch gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted",
          focusRing,
          selected && "bg-accent hover:bg-accent",
        )}
      >
        <span className={cn("w-1 shrink-0 rounded-full", rail)} />
        <span className="min-w-0 flex-1">
          <span className={cn("figures flex flex-wrap items-baseline gap-x-2 text-xl", isRest && "text-muted-foreground")}>
            {notation.figure && <span className="font-semibold text-foreground">{notation.figure}</span>}
            {text && <span className="font-medium">{text}</span>}
            {notation.sendOff && (
              <span className="text-muted-foreground">
                @ <span className="font-semibold text-foreground">{notation.sendOff}</span>
              </span>
            )}
          </span>
          {(details.length > 0 || step.notes) && (
            <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
              {details.map((d) => (
                <span key={d}>{d}</span>
              ))}
              {step.notes && <span className="truncate italic">{step.notes}</span>}
            </span>
          )}
        </span>
      </button>
      <HoverToolbar actions={actions} pinned={selected} />
    </div>
  );
}

function HoverToolbar({ actions, pinned }: { actions: ItemActions; pinned: boolean }) {
  const { noun, onMoveUp, onMoveDown, onDuplicate, onDelete } = actions;
  return (
    <div
      role="toolbar"
      aria-label={`${noun} actions`}
      className={cn(
        "pointer-events-none absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-0.5 rounded-md border bg-card p-0.5 opacity-0 transition-opacity",
        "group-hover/row:pointer-events-auto group-hover/row:opacity-100",
        pinned && "pointer-events-auto opacity-100",
      )}
    >
      {(onMoveUp || onMoveDown) && (
        <>
          <ToolbarButton label={`Move ${noun} up`} shortcut={SHORTCUTS.moveUp} onClick={onMoveUp}>
            <ArrowUpIcon />
          </ToolbarButton>
          <ToolbarButton label={`Move ${noun} down`} shortcut={SHORTCUTS.moveDown} onClick={onMoveDown}>
            <ArrowDownIcon />
          </ToolbarButton>
        </>
      )}
      {onDuplicate && (
        <ToolbarButton label={`Duplicate ${noun}`} shortcut={SHORTCUTS.duplicate} onClick={onDuplicate}>
          <CopyIcon />
        </ToolbarButton>
      )}
      <ToolbarButton label={`Delete ${noun}`} shortcut={SHORTCUTS.delete} onClick={onDelete} destructive>
        <Trash2Icon />
      </ToolbarButton>
    </div>
  );
}

function ToolbarButton({
  label,
  shortcut,
  onClick,
  destructive = false,
  children,
}: {
  label: string;
  shortcut: string;
  onClick?: () => void;
  destructive?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          tabIndex={-1}
          aria-label={label}
          aria-keyshortcuts={shortcut}
          disabled={!onClick}
          onClick={(e) => {
            e.stopPropagation();
            onClick?.();
          }}
          className={cn(destructive && "text-destructive hover:bg-destructive/10 hover:text-destructive")}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent className="flex items-center gap-2">
        {label}
        <Kbd>{shortcut}</Kbd>
      </TooltipContent>
    </Tooltip>
  );
}

function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center justify-center gap-1.5 rounded-xl border-2 border-dotted border-input py-4 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:bg-card hover:text-primary",
        focusRing,
      )}
    >
      <PlusIcon className="size-4" />
      {children}
    </button>
  );
}
