import { useEffect } from "react";
import type { ItemActions } from "./item-actions";
import { findSelected, blockSelection, selectionOrder, type Selection } from "./selection";
import type { WorkoutContent } from "@/lib/workout/schema";

function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA"].includes(target.tagName));
}

function isInSheet(target: EventTarget | null) {
  return target === document.body || (target instanceof HTMLElement && !!target.closest("[data-set-sheet]"));
}

function focusSelectedRow() {
  requestAnimationFrame(() => {
    const row = document.querySelector<HTMLElement>('[data-selection][aria-pressed="true"]');
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "nearest" });
  });
}

export function useEditorShortcuts({
  content,
  selection,
  setSelection,
  actionsFor,
  save,
  inspector,
  showShortcuts,
}: {
  content: WorkoutContent;
  selection: Selection;
  setSelection: (s: Selection) => void;
  actionsFor: (s: Selection) => ItemActions | undefined;
  save: () => void;
  inspector: React.RefObject<HTMLElement | null>;
  showShortcuts: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
        return;
      }

      if (e.key === "Escape" && isTyping(e.target) && inspector.current?.contains(e.target as Node)) {
        e.preventDefault();
        focusSelectedRow();
        return;
      }
      if (!isInSheet(e.target)) return;

      const actions = actionsFor(selection);
      const act = (fn?: () => void) => {
        if (!fn) return;
        e.preventDefault();
        fn();
        focusSelectedRow();
      };

      if (e.altKey && e.key === "ArrowUp") return act(actions?.onMoveUp);
      if (e.altKey && e.key === "ArrowDown") return act(actions?.onMoveDown);
      if (mod && e.key.toLowerCase() === "d") return act(actions?.onDuplicate);
      if (e.key === "Backspace" || e.key === "Delete") return act(actions?.onDelete);

      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !mod && !e.shiftKey) {
        const order: Selection[] = ["workout", ...selectionOrder(content)];
        const i = order.indexOf(selection);
        const next = e.key === "ArrowDown" ? order[Math.min(order.length - 1, i + 1)] : order[Math.max(0, i - 1)];
        return act(() => setSelection(next));
      }

      if (e.key === "Escape" && selection !== "workout") {
        const item = findSelected(content, selection);
        return act(() => setSelection(item.kind === "step" ? blockSelection(item.block.id) : "workout"));
      }

      const onSelectedRow = e.target === document.body || (e.target as HTMLElement).dataset.selection === selection;
      if (e.key === "Enter" && onSelectedRow) {
        const field = inspector.current?.querySelector<HTMLElement>("input, textarea, [role='combobox']");
        if (field) {
          e.preventDefault();
          field.focus();
        }
        return;
      }

      if (e.key === "?") {
        e.preventDefault();
        showShortcuts();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });
}
