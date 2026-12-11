"use client";

import { PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import * as edit from "@/lib/workout/edit";
import { describeAlert, describeStroke, EQUIPMENT_LABELS, MODE_LABELS, STROKE_LABELS } from "@/lib/workout/format";
import {
  EQUIPMENT,
  MODES,
  STROKES,
  type Alert,
  type GoalType,
  type LengthUnit,
  type Mode,
  type Purpose,
  type Stroke,
  type WorkoutStep,
} from "@/lib/workout/schema";
import { DurationInput, Field, FieldGroup, MoreOptions, NumberInput, textOrUndefined, type MoreProps } from "./fields";
import { suggestionSummary, type FieldSuggestions } from "./smart-swimmer/suggestion-card";

export function StepFields({
  step,
  unit,
  more,
  suggest,
  purpose,
  onPurposeChange,
  onChange,
}: {
  step: WorkoutStep;
  unit: LengthUnit;
  more: MoreProps;
  suggest?: FieldSuggestions;
  purpose?: Purpose;
  onPurposeChange?: (purpose: Purpose) => void;
  onChange: (step: WorkoutStep) => void;
}) {
  const goal = step.goal;
  const set = (patch: Partial<WorkoutStep>) => onChange({ ...step, ...patch });
  const isRest = purpose === "recovery";

  const summary = [
    isRest && step.stroke && STROKE_LABELS[step.stroke],
    step.mode && step.mode !== "swim" && MODE_LABELS[step.mode],
    ...(step.equipment ?? []).map((e) => EQUIPMENT_LABELS[e]),
    step.alert && describeAlert(step.alert),
    step.displayName && "Label",
    step.notes && "Notes",
    ...suggestionSummary(suggest),
  ].filter((s) => typeof s === "string");

  const strokeField = <StrokeSelect stroke={step.stroke} onChange={(stroke) => set({ stroke })} />;

  return (
    <>
      {(goal.type === "distance" || goal.type === "distanceWithTime") && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Distance">
            <NumberInput
              value={goal.distance}
              min={1}
              max={100_000}
              suffix={unit}
              onCommit={(distance) => set({ goal: { ...goal, distance } })}
            />
          </Field>
          {goal.type === "distanceWithTime" ? (
            <Field label="Send-off">
              <div className="flex items-center gap-1">
                <DurationInput value={goal.seconds} onCommit={(seconds) => set({ goal: { ...goal, seconds } })} />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Remove send-off"
                  onClick={() => set({ goal: { type: "distance", distance: goal.distance, unit: goal.unit } })}
                >
                  <XIcon />
                </Button>
              </div>
            </Field>
          ) : (
            <Button
              variant="ghost"
              className="self-end justify-start text-muted-foreground"
              onClick={() =>
                set({ goal: { ...goal, type: "distanceWithTime", seconds: defaultSendOff(goal.distance, unit) } })
              }
            >
              <PlusIcon data-icon="inline-start" />
              Add send-off
            </Button>
          )}
        </div>
      )}
      {goal.type === "time" && (
        <Field label="Duration" className="w-1/2 pr-1.5">
          <DurationInput value={goal.seconds} onCommit={(seconds) => set({ goal: { ...goal, seconds } })} />
        </Field>
      )}
      {goal.type === "open" && <p className="text-sm text-muted-foreground">No target. Move on when you’re ready.</p>}

      {!isRest && strokeField}

      <MoreOptions {...more} summary={summary}>
        {purpose && onPurposeChange && (
          <FieldGroup label="Purpose">
            <ToggleGroup type="single" variant="outline" size="sm" value={purpose} onValueChange={(v) => v && onPurposeChange(v as Purpose)}>
              <ToggleGroupItem value="work">Work</ToggleGroupItem>
              <ToggleGroupItem value="recovery">Rest</ToggleGroupItem>
            </ToggleGroup>
          </FieldGroup>
        )}
        <GoalTypeField goal={step.goal} unit={unit} onChange={(goal) => set({ goal })} />
        {isRest && strokeField}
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
          <Input
            value={step.displayName ?? ""}
            maxLength={80}
            placeholder={describeStroke(step) ?? "Descend 1–4"}
            onChange={(e) => set({ displayName: textOrUndefined(e.target.value) })}
          />
        </Field>
        {suggest?.displayName}
        <Field label="Notes">
          <Textarea
            rows={3}
            maxLength={500}
            value={step.notes ?? ""}
            placeholder="Breathe every 3, strong underwaters"
            onChange={(e) => set({ notes: textOrUndefined(e.target.value) })}
          />
        </Field>
        {suggest?.notes}
      </MoreOptions>
    </>
  );
}

function defaultSendOff(distance: number, unit: LengthUnit): number {
  const secondsPer100 = unit === "m" ? 100 : 90;
  return Math.max(15, Math.round(((distance / 100) * secondsPer100) / 5) * 5);
}

function StrokeSelect({ stroke, onChange }: { stroke?: Stroke; onChange: (stroke: Stroke | undefined) => void }) {
  return (
    <Field label="Stroke">
      <Select value={stroke ?? "none"} onValueChange={(v) => onChange(v === "none" ? undefined : (v as Stroke))}>
        <SelectTrigger className="w-full">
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
    </Field>
  );
}

function GoalTypeField({ goal, unit, onChange }: { goal: WorkoutStep["goal"]; unit: LengthUnit; onChange: (goal: WorkoutStep["goal"]) => void }) {
  const current = goal.type === "distanceWithTime" ? "distance" : goal.type;
  return (
    <FieldGroup label="Goal">
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={current}
        onValueChange={(v) => v && v !== current && onChange(edit.changeGoalType(goal, v as GoalType, unit))}
      >
        <ToggleGroupItem value="distance">Distance</ToggleGroupItem>
        <ToggleGroupItem value="time">Time</ToggleGroupItem>
        <ToggleGroupItem value="open">Open</ToggleGroupItem>
      </ToggleGroup>
    </FieldGroup>
  );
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
  const chooseType = (type: string) => {
    if (type === "heartRateZone") onChange({ type, zone: 3 });
    else if (type === "paceRange") onChange({ type, unit, fastSecondsPer100: 80, slowSecondsPer100: 90 });
    else onChange(undefined);
  };
  const paceInverted = alert?.type === "paceRange" && alert.fastSecondsPer100 > alert.slowSecondsPer100;

  return (
    <>
      <Field label="Watch alert">
        <Select value={alert?.type ?? "none"} onValueChange={chooseType}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">None</SelectItem>
            <SelectItem value="heartRateZone">Heart rate zone</SelectItem>
            <SelectItem value="paceRange">Pace range</SelectItem>
          </SelectContent>
        </Select>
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
            {[1, 2, 3, 4, 5].map((zone) => (
              <ToggleGroupItem key={zone} value={String(zone)} className="figures w-9 text-base">
                {zone}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FieldGroup>
      )}

      {alert?.type === "paceRange" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Fastest /100 ${unit}`}>
            <DurationInput
              value={alert.fastSecondsPer100}
              aria-invalid={paceInverted || undefined}
              onCommit={(s) => onChange({ ...alert, fastSecondsPer100: s })}
            />
          </Field>
          <Field label={`Slowest /100 ${unit}`}>
            <DurationInput
              value={alert.slowSecondsPer100}
              aria-invalid={paceInverted || undefined}
              onCommit={(s) => onChange({ ...alert, slowSecondsPer100: s })}
            />
          </Field>
        </div>
      )}
    </>
  );
}
