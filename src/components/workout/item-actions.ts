import * as edit from "@/lib/workout/edit";
import { blockName } from "@/lib/workout/format";
import type { WorkoutContent } from "@/lib/workout/schema";
import { blockSelection, findSelected, stepSelection, type Selection } from "./selection";

export type ItemActions = {
  noun: string;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDuplicate?: () => void;
  onDelete: () => void;
};

export const SHORTCUTS = { moveUp: "⌥↑", moveDown: "⌥↓", duplicate: "⌘D", delete: "⌫" } as const;

type Editor = {
  content: WorkoutContent;
  update: (fn: (w: WorkoutContent) => WorkoutContent) => void;
  select: (s: Selection) => void;
  remove: (message: string, next: WorkoutContent) => void;
};

export function getItemActions(selection: Selection, { content, update, select, remove }: Editor): ItemActions | undefined {
  const item = findSelected(content, selection);

  switch (item.kind) {
    case "workout":
      return undefined;

    case "warmup":
    case "cooldown": {
      const name = item.kind === "warmup" ? "Warm-up" : "Cool-down";
      return {
        noun: name.toLowerCase(),
        onDelete: () => remove(`${name} removed`, { ...content, [item.kind]: undefined }),
      };
    }

    case "block": {
      const { block, blockIndex } = item;
      return {
        noun: "set",
        onMoveUp: blockIndex > 0 ? () => update((w) => edit.moveBlock(w, block.id, -1)) : undefined,
        onMoveDown:
          blockIndex < content.blocks.length - 1 ? () => update((w) => edit.moveBlock(w, block.id, 1)) : undefined,
        onDuplicate: () => {
          const copyId = edit.newId();
          update((w) => edit.duplicateBlock(w, block.id, copyId));
          select(blockSelection(copyId));
        },
        onDelete: () => remove(`${blockName(block, blockIndex)} deleted`, edit.removeBlock(content, block.id)),
      };
    }

    case "step": {
      const { block, step, stepIndex } = item;
      return {
        noun: "step",
        onMoveUp: stepIndex > 0 ? () => update((w) => edit.moveStep(w, block.id, step.id, -1)) : undefined,
        onMoveDown:
          stepIndex < block.steps.length - 1 ? () => update((w) => edit.moveStep(w, block.id, step.id, 1)) : undefined,
        onDuplicate: () => {
          const copyId = edit.newId();
          update((w) => edit.duplicateStep(w, block.id, step.id, copyId));
          select(stepSelection(copyId));
        },
        onDelete: () =>
          remove(
            block.steps.length === 1 ? "Step deleted, and its empty set" : "Step deleted",
            edit.removeStep(content, block.id, step.id),
          ),
      };
    }
  }
}
