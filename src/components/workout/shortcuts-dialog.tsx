"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { SHORTCUTS } from "./item-actions";

const ROWS: { keys: string[]; label: string }[] = [
  { keys: ["↑", "↓"], label: "Select the previous or next item" },
  { keys: ["Enter"], label: "Edit the selected item" },
  { keys: ["Esc"], label: "Back out: field, then step, then set" },
  { keys: [SHORTCUTS.moveUp, SHORTCUTS.moveDown], label: "Move the selected item" },
  { keys: [SHORTCUTS.duplicate], label: "Duplicate" },
  { keys: [SHORTCUTS.delete], label: "Delete (undo from the notification)" },
  { keys: ["⌘S"], label: "Save" },
  { keys: ["?"], label: "Show this list" },
];

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Work through a workout without leaving the keyboard. On Windows, use Ctrl for ⌘ and Alt for ⌥.</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2.5 text-sm">
          {ROWS.map((r) => (
            <div key={r.label} className="contents">
              <dt>
                <KbdGroup>
                  {r.keys.map((k) => (
                    <Kbd key={k}>{k}</Kbd>
                  ))}
                </KbdGroup>
              </dt>
              <dd className="text-muted-foreground">{r.label}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
