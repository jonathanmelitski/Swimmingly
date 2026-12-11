"use client";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import * as edit from "@/lib/workout/edit";
import { blockName } from "@/lib/workout/format";
import { AIM_MAX, MAX_ITERATIONS, type LengthUnit, type WorkoutContent } from "@/lib/workout/schema";
import type { Suggestion } from "@/lib/smart-swimmer";
import { Field, FieldGroup, MoreOptions, NumberInput, Stepper, textOrUndefined, type MoreProps } from "./fields";
import { blockSelection, findSelected, type Selection } from "./selection";
import { SuggestionCard, suggestionSummary, type FieldSuggestions } from "./smart-swimmer/suggestion-card";
import { StepFields } from "./step-fields";

type Update = (fn: (w: WorkoutContent) => WorkoutContent) => void;

export function Inspector({
  content,
  selection,
  update,
  onSelect,
  more,
  suggestions,
  onApplySuggestion,
  onDismissSuggestion,
}: {
  content: WorkoutContent;
  selection: Selection;
  update: Update;
  onSelect: (s: Selection) => void;
  more: MoreProps;
  suggestions: Suggestion[];
  onApplySuggestion: (s: Suggestion) => void;
  onDismissSuggestion: (s: Suggestion) => void;
}) {
  const item = findSelected(content, selection);
  const unit = content.distanceUnit;
  const suggest: FieldSuggestions = Object.fromEntries(
    suggestions.map((s) => [
      s.field,
      <SuggestionCard key={s.id} suggestion={s} onApply={onApplySuggestion} onDismiss={onDismissSuggestion} />,
    ]),
  );

  switch (item.kind) {
    case "workout":
      return (
        <Panel title="Workout">
          <WorkoutFields content={content} update={update} more={more} suggest={suggest} />
        </Panel>
      );

    case "warmup":
    case "cooldown": {
      const key = item.kind;
      return (
        <Panel title={key === "warmup" ? "Warm-up" : "Cool-down"}>
          <StepFields step={item.step} unit={unit} more={more} suggest={suggest} onChange={(step) => update((w) => ({ ...w, [key]: step }))} />
        </Panel>
      );
    }

    case "block": {
      const { block, blockIndex } = item;
      const setBlock = (patch: Partial<typeof block>) =>
        update((w) => edit.updateBlock(w, block.id, (b) => ({ ...b, ...patch })));
      return (
        <Panel title={blockName(block, blockIndex)}>
          <FieldGroup label="Repeats">
            <Stepper
              label="Repeats"
              value={block.iterations}
              min={1}
              max={MAX_ITERATIONS}
              onCommit={(iterations) => setBlock({ iterations })}
            />
          </FieldGroup>
          <AimField value={block.aim} placeholder="What this set is for" onChange={(aim) => setBlock({ aim })} />
          {suggest.aim}
          <MoreOptions
            {...more}
            summary={[...(block.displayName ? ["Name"] : []), ...suggestionSummary({ displayName: suggest.displayName })]}
          >
            <Field label="Name">
              <Input
                value={block.displayName ?? ""}
                placeholder={`Set ${blockIndex + 1}`}
                maxLength={80}
                onChange={(e) => setBlock({ displayName: textOrUndefined(e.target.value) })}
              />
            </Field>
            {suggest.displayName}
          </MoreOptions>
        </Panel>
      );
    }

    case "step": {
      const { block, blockIndex, step } = item;
      const setStep = (fn: (s: typeof step) => typeof step) => update((w) => edit.updateStep(w, block.id, step.id, fn));
      return (
        <Panel
          title={step.purpose === "work" ? "Swim" : "Rest"}
          subtitle={blockName(block, blockIndex)}
          onSubtitleClick={() => onSelect(blockSelection(block.id))}
        >
          <StepFields
            step={step}
            unit={unit}
            more={more}
            suggest={suggest}
            purpose={step.purpose}
            onPurposeChange={(purpose) => setStep((s) => ({ ...s, purpose }))}
            onChange={(next) => setStep((s) => ({ ...next, purpose: s.purpose }))}
          />
        </Panel>
      );
    }
  }
}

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

const POOLS = [
  { value: "25yd", label: "25 yd pool", unit: "yd", length: 25 },
  { value: "25m", label: "25 m pool", unit: "m", length: 25 },
  { value: "50m", label: "50 m pool", unit: "m", length: 50 },
] as const;

function AimField({
  value,
  placeholder,
  onChange,
}: {
  value: string | undefined;
  placeholder: string;
  onChange: (aim: string | undefined) => void;
}) {
  return (
    <Field label="Aim" hint="Smart Swimmer checks the workout against this.">
      <Textarea
        rows={2}
        maxLength={AIM_MAX}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange(textOrUndefined(e.target.value))}
      />
    </Field>
  );
}

function WorkoutFields({
  content,
  update,
  more,
  suggest,
}: {
  content: WorkoutContent;
  update: Update;
  more: MoreProps;
  suggest: FieldSuggestions;
}) {
  const pool =
    content.location === "openWater"
      ? "openWater"
      : (POOLS.find((p) => p.unit === content.distanceUnit && p.length === content.poolLength)?.value ?? "custom");

  const choosePool = (value: string) => {
    if (value === "openWater") {
      update((w) => ({ ...w, location: "openWater", poolLength: undefined }));
      return;
    }
    const p = POOLS.find((x) => x.value === value);
    if (p) update((w) => ({ ...edit.setDistanceUnit(w, p.unit), location: "pool", poolLength: p.length }));
  };

  const summary = [
    content.notes && "Notes",
    pool === "custom" && "Custom pool",
    suggest.notes && "Suggestion",
  ].filter((s) => typeof s === "string");

  return (
    <>
      <Field label="Name">
        <Input
          value={content.displayName}
          maxLength={80}
          aria-invalid={content.displayName.trim() === "" || undefined}
          onChange={(e) => update((w) => ({ ...w, displayName: e.target.value }))}
        />
      </Field>
      {suggest.displayName}
      <AimField
        value={content.aim}
        placeholder="What you want this workout to do, and how it should feel"
        onChange={(aim) => update((w) => ({ ...w, aim }))}
      />
      {suggest.aim}
      <Field label="Pool">
        <Select value={pool} onValueChange={choosePool}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {POOLS.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
            {pool === "custom" && (
              <SelectItem value="custom">{`${content.poolLength ?? 25} ${content.distanceUnit} pool`}</SelectItem>
            )}
            <SelectItem value="openWater">Open water</SelectItem>
          </SelectContent>
        </Select>
      </Field>

      <MoreOptions {...more} summary={summary}>
        <Field label="Notes">
          <Textarea
            rows={4}
            maxLength={2000}
            value={content.notes ?? ""}
            placeholder="Focus, equipment to bring, how it should feel"
            onChange={(e) => update((w) => ({ ...w, notes: textOrUndefined(e.target.value) }))}
          />
        </Field>
        {suggest.notes}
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
            <NumberInput
              value={content.poolLength ?? 25}
              min={1}
              max={100}
              suffix={content.distanceUnit}
              onCommit={(poolLength) => update((w) => ({ ...w, poolLength }))}
            />
          </Field>
        )}
      </MoreOptions>
    </>
  );
}
