"use client";

import { useId, useState } from "react";
import { MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDuration, parseDuration } from "@/lib/workout/format";
import { cn } from "@/lib/utils";

/** Label + control + optional hint. Passes a generated id to the control via render prop. */
export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: React.ReactNode;
  children: (id: string) => React.ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Group label for controls that aren't a single input (toggle groups). */
export function FieldGroup({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="grid gap-1.5">
      <span id={id} className="text-sm leading-none font-medium">
        {label}
      </span>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/**
 * Text input that edits a value via `parse`/`format`. Keeps the raw text while typing,
 * commits whenever the text parses, and snaps back to the last good value on blur.
 */
function ParsedInput<T>({
  value,
  onCommit,
  parse,
  format,
  suffix,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: T;
  onCommit: (value: T) => void;
  parse: (text: string) => { ok: true; value: T } | { ok: false };
  format: (value: T) => string;
  suffix?: string;
}) {
  const [text, setText] = useState(() => format(value));
  const [lastValue, setLastValue] = useState(value);
  // Adopt outside changes (undo, unit switch, another selection) without clobbering typing.
  if (value !== lastValue) {
    setLastValue(value);
    const current = parse(text);
    if (!current.ok || current.value !== value) setText(format(value));
  }
  const invalid = !parse(text).ok;

  return (
    <div className="relative">
      <Input
        {...props}
        value={text}
        aria-invalid={invalid || props["aria-invalid"] || undefined}
        className={cn("figures text-base", suffix && "pr-10", className)}
        onChange={(e) => {
          setText(e.target.value);
          const r = parse(e.target.value);
          if (r.ok && r.value !== value) {
            setLastValue(r.value);
            onCommit(r.value);
          }
        }}
        onBlur={(e) => {
          if (!parse(text).ok) setText(format(value));
          props.onBlur?.(e);
        }}
      />
      {suffix && (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
          {suffix}
        </span>
      )}
    </div>
  );
}

export function NumberInput({
  value,
  onCommit,
  min,
  max,
  integer = false,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "min" | "max"> & {
  value: number;
  onCommit: (value: number) => void;
  min: number;
  max: number;
  integer?: boolean;
  suffix?: string;
}) {
  return (
    <ParsedInput
      {...props}
      inputMode={integer ? "numeric" : "decimal"}
      value={value}
      onCommit={onCommit}
      format={(v) => String(v)}
      parse={(t) => {
        const n = Number(t.trim());
        const ok = t.trim() !== "" && Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isInteger(n));
        return ok ? { ok: true, value: n } : { ok: false };
      }}
    />
  );
}

/** Optional number: empty text commits `undefined`. */
export function OptionalNumberInput({
  value,
  onCommit,
  min,
  max,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "min" | "max"> & {
  value: number | undefined;
  onCommit: (value: number | undefined) => void;
  min: number;
  max: number;
  suffix?: string;
}) {
  return (
    <ParsedInput<number | undefined>
      {...props}
      inputMode="decimal"
      value={value}
      onCommit={onCommit}
      format={(v) => (v === undefined ? "" : String(v))}
      parse={(t) => {
        if (t.trim() === "") return { ok: true, value: undefined };
        const n = Number(t.trim());
        return Number.isFinite(n) && n >= min && n <= max ? { ok: true, value: n } : { ok: false };
      }}
    />
  );
}

/** Duration typed as m:ss (or h:mm:ss, or plain seconds). */
export function DurationInput({
  value,
  onCommit,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: number;
  onCommit: (seconds: number) => void;
  suffix?: string;
}) {
  return (
    <ParsedInput
      {...props}
      inputMode="numeric"
      placeholder="1:30"
      value={value}
      onCommit={onCommit}
      format={formatDuration}
      parse={(t) => {
        const s = parseDuration(t);
        return s !== undefined && s <= 24 * 3600 ? { ok: true, value: s } : { ok: false };
      }}
    />
  );
}

/** Integer with − / + buttons, for repeat counts. */
export function Stepper({
  id,
  value,
  onCommit,
  min,
  max,
  suffix,
}: {
  id?: string;
  value: number;
  onCommit: (value: number) => void;
  min: number;
  max: number;
  suffix?: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Decrease"
        disabled={value <= min}
        onClick={() => onCommit(Math.max(min, value - 1))}
      >
        <MinusIcon />
      </Button>
      <NumberInput id={id} value={value} onCommit={onCommit} min={min} max={max} integer suffix={suffix} className="w-24 text-center" />
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Increase"
        disabled={value >= max}
        onClick={() => onCommit(Math.min(max, value + 1))}
      >
        <PlusIcon />
      </Button>
    </div>
  );
}
