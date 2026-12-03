"use client";

import { ChevronRightIcon, PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import * as edit from "@/lib/workout/edit";
import {
  describeAlert,
  describeStroke,
  EQUIPMENT_LABELS,
  MODE_LABELS,
  STROKE_LABELS,
} from "@/lib/workout/format";
import {
  EQUIPMENT,
  MAX_ITERATIONS,
  MODES,
  STROKES,
  type Alert,
  type GoalType,
  type LengthUnit,
  type Mode,
  type Purpose,
  type Stroke,
  type WorkoutContent,
  type WorkoutStep,
} from "@/lib/workout/schema";
import { cn } from "@/lib/utils";
import { DurationInput, Field, FieldGroup, NumberInput, OptionalNumberInput, Stepper } from "./fields";
import { resolveSelection, type Selection } from "./selection";

/*
 * Progressive disclosure: each panel shows only what most workouts need (distance, stroke,
 * send-off; repeats; name and pool). Everything else sits under "More options", which
 * summarizes what's set while closed and stays open across selections once you open it.
 */

type Update = (fn: (w: WorkoutContent) => WorkoutContent) => void;

/** Empty strings from inputs mean "not set". */
const text = (v: string) => (v.trim() === "" ? undefined : v);

export function Inspector({
  content,
  selection,
  update,
  onSelect,
  moreOpen,
  onMoreOpenChange,
}: {
  content: WorkoutContent;
  selection: Selection;
  update: Update;
  onSelect: (s: Selection) => void;
  moreOpen: boolean;
  onMoreOpenChange: (open: boolean) => void;
}) {
  const r = resolveSelection(content, selection);
  const unit = content.distanceUnit;
  const more = { open: moreOpen, onOpenChange: onMoreOpenChange };

  switch (r.kind) {
    case "workout":
      return (
        <Panel title="Workout">
          <WorkoutFields content={content} update={update} more={more} />
        </Panel>
      );

    case "warmup":
    case "cooldown": {
      const key = r.kind;
      return (
        <Panel title={key === "warmup" ? "Warm-up" : "Cool-down"}>
          <StepFields step={r.step} unit={unit} more={more} onChange={(step) => update((w) => ({ ...w, [key]: step }))} />
        </Panel>
      );
    }

    case "block": {
      const { block, index } = r;
      const setBlock = (patch: Partial<typeof block>) =>
        update((w) => edit.updateBlock(w, block.id, (b) => ({ ...b, ...patch })));
      return (
        <Panel title={block.displayName ?? `Set ${index + 1}`}>
          <Field label="Repeats">
            {(id) => (
              <Stepper id={id} value={block.iterations} min={1} max={MAX_ITERATIONS} onCommit={(iterations) => setBlock({ iterations })} />
            )}
          </Field>
          <MoreOptions {...more} summary={block.displayName ? ["Name"] : []}>
            <Field label="Name">
              {(id) => (
                <Input
                  id={id}
                  value={block.displayName ?? ""}
                  placeholder={`Set ${index + 1}`}
                  maxLength={80}
                  onChange={(e) => setBlock({ displayName: text(e.target.value) })}
                />
              )}
            </Field>
          </MoreOptions>
        </Panel>
      );
    }

    case "step": {
      const { block, blockIndex, step } = r;
      return (
        <Panel
          title={step.purpose === "work" ? "Swim" : "Rest"}
          subtitle={block.displayName ?? `Set ${blockIndex + 1}`}
          onSubtitleClick={() => onSelect({ kind: "block", blockId: block.id })}
        >
          <StepFields
            step={step}
            unit={unit}
            more={more}
            purpose={step.purpose}
            onPurposeChange={(purpose) => update((w) => edit.updateStep(w, block.id, step.id, (s) => ({ ...s, purpose })))}
            onChange={(next) => update((w) => edit.updateStep(w, block.id, step.id, (s) => ({ ...next, purpose: s.purpose })))}
          />
        </Panel>
      );
    }
  }
}

// --- Layout --------------------------------------------------------------------

function Panel({
  title,
  subtitle,
  onSubtitleClick,
  children,
}: {
  title: string;
  subtitle?: string;
  onSubtitleClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-14 shrink-0 flex-col justify-center border-b px-4">
        {subtitle && (
          <button
            type="button"
            onClick={onSubtitleClick}
            className="w-fit truncate text-xs text-muted-foreground hover:text-primary hover:underline"
          >
            {subtitle}
          </button>
        )}
        <h2 className="truncate font-heading text-lg leading-tight font-semibold">{title}</h2>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-5">{children}</div>
    </div>
  );
}

type MoreProps = { open: boolean; onOpenChange: (open: boolean) => void };

/** The second layer. While closed it lists what's set inside, so nothing is hidden silently. */
function MoreOptions({ open, onOpenChange, summary, children }: MoreProps & { summary: string[]; children: React.ReactNode }) {
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className="-mx-4 border-t px-4 pt-4">
      <CollapsibleTrigger className="flex w-full min-w-0 items-center gap-1.5 rounded-sm text-left text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
        <ChevronRightIcon className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
        <span className="shrink-0">More options</span>
        {!open && summary.length > 0 && (
          <span className="min-w-0 truncate pl-1 font-normal text-muted-foreground">{summary.join(", ")}</span>
        )}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-5 pt-5">{children}</CollapsibleContent>
    </Collapsible>
  );
}

// --- Workout -------------------------------------------------------------------

/** Common pool setups, so location, units and length are one choice. */
const POOL_PRESETS = [
  { key: "pool-25-yd", label: "25 yd pool", unit: "yd", length: 25 },
  { key: "pool-25-m", label: "25 m pool", unit: "m", length: 25 },
  { key: "pool-50-m", label: "50 m pool", unit: "m", length: 50 },
] as const;

function poolKey(w: WorkoutContent): string {
  if (w.location === "openWater") return "openWater";
  return POOL_PRESETS.find((p) => p.unit === w.distanceUnit && p.length === w.poolLength)?.key ?? "custom";
}

function WorkoutFields({ content, update, more }: { content: WorkoutContent; update: Update; more: MoreProps }) {
  const key = poolKey(content);
  const summary = [content.notes && "Notes", key === "custom" && "Custom pool"].filter(Boolean) as string[];
  return (
    <>
      <Field label="Name">
        {(id) => (
          <Input
            id={id}
            value={content.displayName}
            maxLength={80}
            aria-invalid={content.displayName.trim() === "" || undefined}
            onChange={(e) => update((w) => ({ ...w, displayName: e.target.value }))}
          />
        )}
      </Field>
      <Field label="Pool">
        {(id) => (
          <Select
            value={key}
            onValueChange={(v) => {
              if (v === "openWater") return update((w) => ({ ...w, location: "openWater", poolLength: undefined }));
              const p = POOL_PRESETS.find((x) => x.key === v);
              if (p) update((w) => ({ ...edit.setDistanceUnit(w, p.unit), location: "pool", poolLength: p.length }));
            }}
          >
            <SelectTrigger id={id} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {POOL_PRESETS.map((p) => (
                <SelectItem key={p.key} value={p.key}>
                  {p.label}
                </SelectItem>
              ))}
              {key === "custom" && (
                <SelectItem value="custom">
                  {content.poolLength ? `${content.poolLength} ${content.distanceUnit} pool` : `Pool (${content.distanceUnit})`}
                </SelectItem>
              )}
              <SelectItem value="openWater">Open water</SelectItem>
            </SelectContent>
          </Select>
        )}
      </Field>
      <MoreOptions {...more} summary={summary}>
        <Field label="Notes">
          {(id) => (
            <Textarea
              id={id}
              rows={4}
              maxLength={2000}
              value={content.notes ?? ""}
              placeholder="Focus, equipment to bring, how it should feel"
              onChange={(e) => update((w) => ({ ...w, notes: text(e.target.value) }))}
            />
          )}
        </Field>
        <FieldGroup label="Units" hint="Switching relabels distances. It doesn’t convert them.">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={content.distanceUnit}
            onValueChange={(v) => v && update((w) => edit.setDistanceUnit(w, v as LengthUnit))}
          >
            <ToggleGroupItem value="yd">Yards</ToggleGroupItem>
            <ToggleGroupItem value="m">Meters</ToggleGroupItem>
          </ToggleGroup>
        </FieldGroup>
        {content.location === "pool" && (
          <Field label="Pool length">
            {(id) => (
              <OptionalNumberInput
                id={id}
                value={content.poolLength}
                min={1}
                max={100}
                suffix={content.distanceUnit}
                placeholder="25"
                onCommit={(poolLength) => update((w) => ({ ...w, poolLength }))}
              />
            )}
          </Field>
        )}
      </MoreOptions>
    </>
  );
}

// --- Step ----------------------------------------------------------------------

const GOAL_OPTIONS: { value: Exclude<GoalType, "distanceWithTime">; label: string }[] = [
  { value: "distance", label: "Distance" },
  { value: "time", label: "Time" },
  { value: "open", label: "Open" },
];

function StrokeSelect({ step, onChange }: { step: WorkoutStep; onChange: (stroke: Stroke | undefined) => void }) {
  return (
    <Field label="Stroke">
      {(id) => (
        <Select value={step.stroke ?? "none"} onValueChange={(v) => onChange(v === "none" ? undefined : (v as Stroke))}>
          <SelectTrigger id={id} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Not set</SelectItem>
            {STROKES.map((s) => (
              <SelectItem key={s} value={s}>
                {STROKE_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Field>
  );
}

function StepFields({
  step,
  unit,
  more,
  purpose,
  onPurposeChange,
  onChange,
}: {
  step: WorkoutStep;
  unit: LengthUnit;
  more: MoreProps;
  /** Only interval steps have a purpose; warm-up and cool-down don't. */
  purpose?: Purpose;
  onPurposeChange?: (p: Purpose) => void;
  onChange: (step: WorkoutStep) => void;
}) {
  const g = step.goal;
  const set = (patch: Partial<WorkoutStep>) => onChange({ ...step, ...patch });
  const rest = purpose === "recovery";
  const goalChoice = g.type === "distanceWithTime" ? "distance" : g.type;

  const summary = [
    rest && step.stroke && STROKE_LABELS[step.stroke],
    step.mode && step.mode !== "swim" && MODE_LABELS[step.mode],
    ...(step.equipment ?? []).map((e) => EQUIPMENT_LABELS[e]),
    step.alert && describeAlert(step.alert),
    step.displayName && "Label",
    step.notes && "Notes",
  ].filter(Boolean) as string[];

  return (
    <>
      {/* Layer 1: the target. */}
      {(g.type === "distance" || g.type === "distanceWithTime") && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Distance">
            {(id) => (
              <NumberInput id={id} value={g.distance} min={1} max={100_000} suffix={unit} onCommit={(distance) => set({ goal: { ...g, distance } })} />
            )}
          </Field>
          {g.type === "distanceWithTime" ? (
            <Field label="Send-off">
              {(id) => (
                <div className="flex items-center gap-1">
                  <DurationInput id={id} value={g.seconds} onCommit={(seconds) => set({ goal: { ...g, seconds } })} />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Remove send-off"
                    onClick={() => set({ goal: { type: "distance", distance: g.distance, unit: g.unit } })}
                  >
                    <XIcon />
                  </Button>
                </div>
              )}
            </Field>
          ) : (
            <div className="flex items-end">
              <Button
                variant="ghost"
                className="w-full justify-start text-muted-foreground"
                onClick={() => set({ goal: { ...g, type: "distanceWithTime", seconds: defaultSendOff(g.distance, unit) } })}
              >
                <PlusIcon data-icon="inline-start" />
                Add send-off
              </Button>
            </div>
          )}
        </div>
      )}
      {g.type === "time" && (
        <Field label="Duration" className="w-1/2 pr-1.5">
          {(id) => <DurationInput id={id} value={g.seconds} onCommit={(seconds) => set({ goal: { ...g, seconds } })} />}
        </Field>
      )}
      {g.type === "open" && <p className="text-sm text-muted-foreground">No target. Move on when you’re ready.</p>}

      {/* Layer 1: what to swim. Rest steps rarely need a stroke, so it moves down a layer. */}
      {!rest && <StrokeSelect step={step} onChange={(stroke) => set({ stroke })} />}

      {/* Layer 2. */}
      <MoreOptions {...more} summary={summary}>
        {purpose && onPurposeChange && (
          <FieldGroup label="Purpose">
            <ToggleGroup type="single" variant="outline" size="sm" value={purpose} onValueChange={(v) => v && onPurposeChange(v as Purpose)}>
              <ToggleGroupItem value="work">Work</ToggleGroupItem>
              <ToggleGroupItem value="recovery">Rest</ToggleGroupItem>
            </ToggleGroup>
          </FieldGroup>
        )}
        <FieldGroup label="Goal">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={goalChoice}
            onValueChange={(v) => v && v !== goalChoice && set({ goal: edit.changeGoalType(g, v as GoalType, unit) })}
          >
            {GOAL_OPTIONS.map((o) => (
              <ToggleGroupItem key={o.value} value={o.value}>
                {o.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FieldGroup>
        {rest && <StrokeSelect step={step} onChange={(stroke) => set({ stroke })} />}
        <FieldGroup label="Type">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={step.mode ?? "swim"}
            onValueChange={(v) => v && set({ mode: v === "swim" ? undefined : (v as Mode) })}
          >
            {MODES.map((m) => (
              <ToggleGroupItem key={m} value={m}>
                {MODE_LABELS[m]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FieldGroup>
        <FieldGroup label="Equipment">
          <ToggleGroup
            type="multiple"
            variant="outline"
            size="sm"
            spacing={1}
            className="flex-wrap"
            value={step.equipment ?? []}
            onValueChange={(v) => set({ equipment: v.length ? EQUIPMENT.filter((e) => v.includes(e)) : undefined })}
          >
            {EQUIPMENT.map((e) => (
              <ToggleGroupItem key={e} value={e}>
                {EQUIPMENT_LABELS[e]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FieldGroup>
        <AlertFields alert={step.alert} unit={unit} onChange={(alert) => set({ alert })} />
        <Field label="Label" hint="Shown instead of the stroke.">
          {(id) => (
            <Input
              id={id}
              value={step.displayName ?? ""}
              maxLength={80}
              placeholder={describeStroke(step) ?? "Descend 1–4"}
              onChange={(e) => set({ displayName: text(e.target.value) })}
            />
          )}
        </Field>
        <Field label="Notes">
          {(id) => (
            <Textarea
              id={id}
              rows={3}
              maxLength={500}
              value={step.notes ?? ""}
              placeholder="Breathe every 3, strong underwaters"
              onChange={(e) => set({ notes: text(e.target.value) })}
            />
          )}
        </Field>
      </MoreOptions>
    </>
  );
}

/** A reasonable first send-off: about 1:30 per 100 yd (1:40 per 100 m), rounded to 5 seconds. */
function defaultSendOff(distance: number, unit: LengthUnit): number {
  const per100 = unit === "m" ? 100 : 90;
  return Math.max(15, Math.round(((distance / 100) * per100) / 5) * 5);
}

function AlertFields({
  alert,
  unit,
  onChange,
}: {
  alert: Alert | undefined;
  unit: LengthUnit;
  onChange: (alert: Alert | undefined) => void;
}) {
  return (
    <>
      <Field label="Watch alert">
        {(id) => (
          <Select
            value={alert?.type ?? "none"}
            onValueChange={(v) => {
              if (v === "heartRateZone") onChange({ type: "heartRateZone", zone: 3 });
              else if (v === "paceRange") onChange({ type: "paceRange", unit, fastSecondsPer100: 80, slowSecondsPer100: 90 });
              else onChange(undefined);
            }}
          >
            <SelectTrigger id={id} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              <SelectItem value="heartRateZone">Heart rate zone</SelectItem>
              <SelectItem value="paceRange">Pace range</SelectItem>
            </SelectContent>
          </Select>
        )}
      </Field>
      {alert?.type === "heartRateZone" && (
        <FieldGroup label="Zone">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={String(alert.zone)}
            onValueChange={(v) => v && onChange({ ...alert, zone: Number(v) })}
          >
            {[1, 2, 3, 4, 5].map((z) => (
              <ToggleGroupItem key={z} value={String(z)} className="figures w-9 text-base">
                {z}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FieldGroup>
      )}
      {alert?.type === "paceRange" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Fastest /100 ${unit}`}>
            {(id) => (
              <DurationInput
                id={id}
                value={alert.fastSecondsPer100}
                aria-invalid={alert.fastSecondsPer100 > alert.slowSecondsPer100 || undefined}
                onCommit={(s) => onChange({ ...alert, fastSecondsPer100: s })}
              />
            )}
          </Field>
          <Field label={`Slowest /100 ${unit}`}>
            {(id) => (
              <DurationInput
                id={id}
                value={alert.slowSecondsPer100}
                aria-invalid={alert.fastSecondsPer100 > alert.slowSecondsPer100 || undefined}
                onCommit={(s) => onChange({ ...alert, slowSecondsPer100: s })}
              />
            )}
          </Field>
        </div>
      )}
    </>
  );
}
