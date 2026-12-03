"use client";

import { ArrowDownIcon, ArrowUpIcon, CopyIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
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
import { selectionKey, type Selection } from "./selection";
import { TONE, type Tone } from "./tone";

/**
 * The workout as a swimmer reads it on deck: big totals, then each part of the workout
 * in pool notation ("8 × 100 Free @ 1:30"). Clicking anything opens it in the inspector.
 * Item tools stay out of sight until you hover or select the item.
 *
 * Every selectable element carries `data-selection` so the editor can move focus to it
 * during keyboard navigation.
 */
export function SetSheet({
  content,
  selection,
  actionsFor,
  onSelect,
  onAddWarmup,
  onAddCooldown,
  onAddBlock,
  onAddStep,
}: {
  content: WorkoutContent;
  selection: Selection;
  actionsFor: (s: Selection) => ItemActions | undefined;
  onSelect: (s: Selection) => void;
  onAddWarmup: () => void;
  onAddCooldown: () => void;
  onAddBlock: () => void;
  onAddStep: (blockId: string, purpose: Purpose) => void;
}) {
  const totals = workoutTotals(content);
  const unit = content.distanceUnit;
  const where =
    content.location === "pool" && content.poolLength
      ? `${content.poolLength} ${unit} pool`
      : LOCATION_LABELS[content.location];
  const isSelected = (s: Selection) => selectionKey(s) === selectionKey(selection);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 md:px-8">
      <button
        type="button"
        data-selection="workout"
        onClick={() => onSelect({ kind: "workout" })}
        aria-pressed={selection.kind === "workout"}
        className={cn(
          "-mx-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          selection.kind === "workout" && "bg-muted/70",
        )}
      >
        <h1 className="font-heading text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          {content.displayName || "Untitled workout"}
        </h1>
        <div className="mt-4 flex flex-wrap items-end gap-x-10 gap-y-3">
          <Stat label="Distance" value={totals.distance.toLocaleString("en-US")} unit={unit} />
          <Stat
            label={totals.hasUntimedSteps && totals.seconds > 0 ? "Timed sets" : "Time"}
            value={totals.seconds > 0 ? formatDuration(totals.seconds) : "—"}
            unit={totals.hasUntimedSteps && totals.seconds > 0 ? "+" : undefined}
          />
          <span className="pb-1 text-sm text-muted-foreground">{where}</span>
        </div>
        {content.notes && <p className="mt-3 max-w-prose text-sm whitespace-pre-line text-muted-foreground">{content.notes}</p>}
      </button>

      {content.warmup ? (
        <SingleStepCard
          title="Warm-up"
          sel={{ kind: "warmup" }}
          step={content.warmup}
          tone="sun"
          selected={selection.kind === "warmup"}
          actions={actionsFor({ kind: "warmup" })!}
          onSelect={onSelect}
        />
      ) : (
        <AddPart onClick={onAddWarmup}>Click to add warm-up</AddPart>
      )}

      <section aria-labelledby="main-set-heading" className="flex flex-col gap-3">
        <h2 id="main-set-heading" className="font-heading text-sm font-semibold text-muted-foreground">
          Main set
        </h2>
        {content.blocks.map((block, i) => {
          const blockSel: Selection = { kind: "block", blockId: block.id };
          const containsSelection =
            isSelected(blockSel) || (selection.kind === "step" && selection.blockId === block.id);
          return (
            <BlockCard
              key={block.id}
              block={block}
              index={i}
              unit={unit}
              sel={blockSel}
              selected={isSelected(blockSel)}
              containsSelection={containsSelection}
              actions={actionsFor(blockSel)!}
              onSelect={onSelect}
              onAddStep={(purpose) => onAddStep(block.id, purpose)}
            >
              {block.steps.map((step) => {
                const stepSel: Selection = { kind: "step", blockId: block.id, stepId: step.id };
                return (
                  <StepRow
                    key={step.id}
                    sel={stepSel}
                    step={step}
                    tone={step.purpose === "work" ? "work" : "shallow"}
                    rest={step.purpose === "recovery"}
                    selected={isSelected(stepSel)}
                    actions={actionsFor(stepSel)!}
                    onSelect={onSelect}
                  />
                );
              })}
            </BlockCard>
          );
        })}
        <AddPart onClick={onAddBlock}>
          {content.blocks.length === 0 ? "Click to add your first set" : "Click to add another set"}
        </AddPart>
      </section>

      {content.cooldown ? (
        <SingleStepCard
          title="Cool-down"
          sel={{ kind: "cooldown" }}
          step={content.cooldown}
          tone="dusk"
          selected={selection.kind === "cooldown"}
          actions={actionsFor({ kind: "cooldown" })!}
          onSelect={onSelect}
        />
      ) : (
        <AddPart onClick={onAddCooldown}>Click to add cool-down</AddPart>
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

// --- Hover toolbar ---------------------------------------------------------------

function ToolbarButton({
  label,
  shortcut,
  onClick,
  destructive,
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
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          aria-keyshortcuts={shortcut}
          disabled={!onClick}
          tabIndex={-1}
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

/**
 * Floating toolbar pinned to the right of a row. Hidden until the row (named group `row`)
 * is hovered, and always shown for the selected row so touch users can reach it.
 * Its buttons are skipped by Tab; keyboard users have shortcuts instead.
 */
function HoverToolbar({ actions, visible }: { actions: ItemActions; visible: boolean }) {
  const { noun, onMoveUp, onMoveDown, onDuplicate, onDelete } = actions;
  const canMove = onMoveUp || onMoveDown;
  return (
    <div
      role="toolbar"
      aria-label={`${noun} actions`}
      className={cn(
        "absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-0.5 rounded-md border bg-card p-0.5 opacity-0 transition-opacity",
        "pointer-events-none group-hover/row:pointer-events-auto group-hover/row:opacity-100",
        visible && "pointer-events-auto opacity-100",
      )}
    >
      {canMove && (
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

// --- Cards & rows ------------------------------------------------------------------

const rowFocus = "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

/** Warm-up and cool-down: a card holding one step. */
function SingleStepCard({
  title,
  sel,
  step,
  tone,
  selected,
  actions,
  onSelect,
}: {
  title: string;
  sel: Selection;
  step: WorkoutStep;
  tone: Tone;
  selected: boolean;
  actions: ItemActions;
  onSelect: (s: Selection) => void;
}) {
  return (
    <section aria-label={title} className={cn("rounded-xl border bg-card px-1.5 pt-2 pb-1.5", selected && "border-primary/50")}>
      <h2 className="px-2.5 pb-0.5 font-heading text-sm font-semibold text-muted-foreground">{title}</h2>
      <StepRow sel={sel} step={step} tone={tone} selected={selected} actions={actions} onSelect={onSelect} />
    </section>
  );
}

function BlockCard({
  block,
  index,
  unit,
  sel,
  selected,
  containsSelection,
  actions,
  onSelect,
  onAddStep,
  children,
}: {
  block: IntervalBlock;
  index: number;
  unit: string;
  sel: Selection;
  selected: boolean;
  containsSelection: boolean;
  actions: ItemActions;
  onSelect: (s: Selection) => void;
  onAddStep: (purpose: Purpose) => void;
  children: React.ReactNode;
}) {
  const totals = blockTotals(block);
  return (
    <section
      aria-label={block.displayName ?? `Set ${index + 1}`}
      className={cn("group/card rounded-xl border bg-card", containsSelection && "border-primary/50")}
    >
      <div className="group/row relative">
        <button
          type="button"
          data-selection={selectionKey(sel)}
          onClick={() => onSelect(sel)}
          aria-pressed={selected}
          className={cn(
            "flex w-full items-baseline gap-3 rounded-t-xl px-4 pt-3 pb-1.5 text-left transition-colors hover:bg-muted/60 focus-visible:ring-inset",
            rowFocus,
            selected && "bg-accent/70",
          )}
        >
          <span className="figures w-12 shrink-0 text-3xl leading-none font-semibold text-primary">
            {block.iterations}
            <span className="text-xl">×</span>
          </span>
          <h3 className="min-w-0 flex-1 truncate font-heading text-lg font-semibold">
            {block.displayName ?? `Set ${index + 1}`}
          </h3>
          <span className="figures flex shrink-0 gap-4 text-base text-muted-foreground">
            {totals.distance > 0 && <span>{`${totals.distance.toLocaleString("en-US")} ${unit}`}</span>}
            {totals.seconds > 0 && (
              <span>
                {formatDuration(totals.seconds)}
                {totals.hasUntimedSteps && "+"}
              </span>
            )}
          </span>
        </button>
        <HoverToolbar actions={actions} visible={selected} />
      </div>
      <div className="flex flex-col gap-0.5 px-1.5 pb-1.5">{children}</div>
      {/* Adding steps is a second-level action: revealed when you're working in this set. */}
      <div
        className={cn(
          "hidden gap-1 border-t border-dashed px-3 py-1.5 group-hover/card:flex group-focus-within/card:flex",
          containsSelection && "flex",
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
  sel,
  step,
  tone,
  rest = false,
  selected,
  actions,
  onSelect,
}: {
  sel: Selection;
  step: WorkoutStep;
  tone: Tone;
  rest?: boolean;
  selected: boolean;
  actions: ItemActions;
  onSelect: (s: Selection) => void;
}) {
  const n = stepNotation(step);
  const text = n.text || (rest ? "Rest" : "");
  const meta = [
    ...(step.equipment ?? []).map((e) => EQUIPMENT_LABELS[e]),
    ...(step.alert ? [describeAlert(step.alert)] : []),
  ];
  return (
    <div className="group/row relative">
      <button
        type="button"
        data-selection={selectionKey(sel)}
        onClick={() => onSelect(sel)}
        aria-pressed={selected}
        className={cn(
          "flex w-full items-stretch gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted",
          rowFocus,
          selected && "bg-accent hover:bg-accent",
        )}
      >
        <span className={cn("w-1 shrink-0 rounded-full", TONE[tone].rail)} />
        <span className="min-w-0 flex-1">
          <span className={cn("figures flex flex-wrap items-baseline gap-x-2 text-xl", rest && "text-muted-foreground")}>
            {n.figure && <span className="font-semibold text-foreground">{n.figure}</span>}
            {text && <span className="font-medium">{text}</span>}
            {n.sendOff && (
              <span className="text-muted-foreground">
                @ <span className="font-semibold text-foreground">{n.sendOff}</span>
              </span>
            )}
          </span>
          {(meta.length > 0 || step.notes) && (
            <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
              {meta.map((m) => (
                <span key={m}>{m}</span>
              ))}
              {step.notes && <span className="truncate italic">{step.notes}</span>}
            </span>
          )}
        </span>
      </button>
      <HoverToolbar actions={actions} visible={selected} />
    </div>
  );
}

function AddPart({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center justify-center gap-1.5 rounded-xl border-2 border-dotted border-input py-4 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:bg-card hover:text-primary",
        rowFocus,
      )}
    >
      <PlusIcon className="size-4" />
      {children}
    </button>
  );
}
