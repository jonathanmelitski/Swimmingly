"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import * as edit from "@/lib/workout/edit";
import type { WorkoutContent } from "@/lib/workout/schema";
import { resolveSelection, selectionKey, selectionOrder, type Selection } from "./selection";

/** Move/duplicate/delete for one item. Shared by the hover toolbar and keyboard shortcuts. */
export type ItemActions = {
  noun: string;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDuplicate?: () => void;
  onDelete: () => void;
};

/** Shortcut labels, shown in tooltips and the shortcuts dialog. */
export const SHORTCUTS = {
  moveUp: "⌥↑",
  moveDown: "⌥↓",
  duplicate: "⌘D",
  delete: "⌫",
} as const;

type Update = (fn: (w: WorkoutContent) => WorkoutContent) => void;

/**
 * Returns `actionsFor(selection)`. Deleting keeps the selection on a nearby item so you can
 * keep working from the keyboard; every delete can be undone from the toast.
 */
export function useItemActions({
  content,
  update,
  selection,
  setSelection,
}: {
  content: WorkoutContent;
  update: Update;
  selection: Selection;
  setSelection: (s: Selection) => void;
}) {
  return useCallback(
    (sel: Selection): ItemActions | undefined => {
      const r = resolveSelection(content, sel);
      const selectedKey = selectionKey(selection);

      const remove = (message: string, fn: (w: WorkoutContent) => WorkoutContent, removedKeys: string[]) => {
        const before = content;
        const after = fn(content);
        update(() => after);
        if (removedKeys.includes(selectedKey)) {
          // Land on the next surviving item, else the previous one, else the workout.
          const order = selectionOrder(before);
          const i = order.findIndex((s) => selectionKey(s) === selectedKey);
          const survives = (s: Selection) =>
            !removedKeys.includes(selectionKey(s)) && resolveSelection(after, s).kind !== "workout";
          const next = order.slice(i + 1).find(survives) ?? order.slice(0, i).reverse().find(survives);
          setSelection(next ?? { kind: "workout" });
        }
        toast(message, { action: { label: "Undo", onClick: () => update(() => before) } });
      };

      switch (r.kind) {
        case "workout":
          return undefined;
        case "warmup":
        case "cooldown": {
          const key = r.kind;
          const label = key === "warmup" ? "Warm-up" : "Cool-down";
          return {
            noun: label.toLowerCase(),
            onDelete: () => remove(`${label} removed`, (w) => ({ ...w, [key]: undefined }), [key]),
          };
        }
        case "block": {
          const { block, index } = r;
          const keys = [selectionKey(sel), ...block.steps.map((s) => `step:${s.id}`)];
          return {
            noun: "set",
            onMoveUp: index > 0 ? () => update((w) => edit.moveBlock(w, block.id, -1)) : undefined,
            onMoveDown:
              index < content.blocks.length - 1 ? () => update((w) => edit.moveBlock(w, block.id, 1)) : undefined,
            onDuplicate: () => {
              const copyId = edit.newId();
              update((w) => edit.duplicateBlock(w, block.id, copyId));
              setSelection({ kind: "block", blockId: copyId });
            },
            onDelete: () => remove(`${block.displayName ?? `Set ${index + 1}`} deleted`, (w) => edit.removeBlock(w, block.id), keys),
          };
        }
        case "step": {
          const { block, step, index } = r;
          const lastStep = block.steps.length <= 1;
          return {
            noun: "step",
            onMoveUp: index > 0 ? () => update((w) => edit.moveStep(w, block.id, step.id, -1)) : undefined,
            onMoveDown:
              index < block.steps.length - 1 ? () => update((w) => edit.moveStep(w, block.id, step.id, 1)) : undefined,
            onDuplicate: () => {
              const copyId = edit.newId();
              update((w) => edit.duplicateStep(w, block.id, step.id, copyId));
              setSelection({ kind: "step", blockId: block.id, stepId: copyId });
            },
            onDelete: () =>
              remove(
                lastStep ? "Step deleted, and its empty set" : "Step deleted",
                (w) => edit.removeStep(w, block.id, step.id),
                lastStep ? [selectionKey(sel), `block:${block.id}`] : [selectionKey(sel)],
              ),
          };
        }
      }
    },
    [content, update, selection, setSelection],
  );
}
