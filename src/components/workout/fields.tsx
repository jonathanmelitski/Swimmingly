"use client";

import { useId, useState } from "react";
import { ChevronRightIcon, MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { formatDuration, parseDuration } from "@/lib/workout/format";
import { cn } from "@/lib/utils";

export const textOrUndefined = (v: string) => (v.trim() === "" ? undefined : v);

export type MoreProps = { open: boolean; onOpenChange: (open: boolean) => void };

export function MoreOptions({
  open,
  onOpenChange,
  summary,
  children,
}: MoreProps & { summary: string[]; children: React.ReactNode }) {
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

export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("grid gap-1.5", className)}>
      <span className="text-sm leading-none font-medium">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

// Not a <label>: clicking label text would press the first button inside.
export function FieldGroup({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="grid gap-1.5">
      <span id={id} className="text-sm leading-none font-medium">
        {label}
      </span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}

type ParsedInputProps<T> = Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: T;
  onCommit: (value: T) => void;
  parse: (text: string) => T | undefined;
  format: (value: T) => string;
  suffix?: string;
};

function ParsedInput<T>({ value, onCommit, parse, format, suffix, className, ...props }: ParsedInputProps<T>) {
  const [text, setText] = useState(() => format(value));
  const [shownValue, setShownValue] = useState(value);

  if (value !== shownValue) {
    setShownValue(value);
    setText(format(value));
  }

  const invalid = parse(text) === undefined;

  return (
    <div className="relative">
      <Input
        {...props}
        value={text}
        aria-invalid={invalid || props["aria-invalid"] || undefined}
        className={cn("figures text-base", suffix && "pr-10", className)}
        onChange={(e) => {
          setText(e.target.value);
          const parsed = parse(e.target.value);
          if (parsed !== undefined) {
            setShownValue(parsed);
            onCommit(parsed);
          }
        }}
        onBlur={() => {
          if (invalid) setText(format(value));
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

type NumberInputProps = Omit<ParsedInputProps<number>, "parse" | "format" | "min" | "max"> & {
  min: number;
  max: number;
  integer?: boolean;
};

export function NumberInput({ min, max, integer = false, ...props }: NumberInputProps) {
  return (
    <ParsedInput
      {...props}
      inputMode={integer ? "numeric" : "decimal"}
      format={String}
      parse={(text) => {
        const n = Number(text.trim());
        const ok = text.trim() !== "" && n >= min && n <= max && (!integer || Number.isInteger(n));
        return ok ? n : undefined;
      }}
    />
  );
}

export function DurationInput(props: Omit<ParsedInputProps<number>, "parse" | "format">) {
  return <ParsedInput {...props} inputMode="numeric" placeholder="1:30" format={formatDuration} parse={parseDuration} />;
}

export function Stepper({
  label,
  value,
  min,
  max,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (value: number) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Button variant="outline" size="icon" aria-label="Decrease" disabled={value <= min} onClick={() => onCommit(value - 1)}>
        <MinusIcon />
      </Button>
      <NumberInput aria-label={label} value={value} min={min} max={max} integer onCommit={onCommit} className="w-24 text-center" />
      <Button variant="outline" size="icon" aria-label="Increase" disabled={value >= max} onClick={() => onCommit(value + 1)}>
        <PlusIcon />
      </Button>
    </div>
  );
}
