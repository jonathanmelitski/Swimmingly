"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { CopyIcon, KeyboardIcon, MoreHorizontalIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import { usePersistentFlag } from "@/hooks/use-persistent-flag";
import * as edit from "@/lib/workout/edit";
import { contentOf, type Purpose, type Workout, type WorkoutContent } from "@/lib/workout/schema";
import { duplicateWorkoutAction, saveWorkoutAction } from "@/app/(app)/workouts/actions";
import { DeleteWorkoutDialog } from "./delete-workout-dialog";
import { Inspector } from "./inspector";
import { useItemActions } from "./item-actions";
import { parentSelection, selectionKey, selectionOrder, type Selection } from "./selection";
import { SetSheet } from "./set-sheet";
import { ShortcutsDialog } from "./shortcuts-dialog";

/** True when a keystroke belongs to a text field, menu or dialog rather than the sheet. */
function isOwnedByControl(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return true;
  return !!target.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]');
}

function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (["INPUT", "TEXTAREA"].includes(target.tagName) || target.isContentEditable);
}

/**
 * Content | inspector editor for one workout. Edits are local until saved; saving sends
 * the whole document with the version it was based on, so concurrent edits are detected.
 *
 * Mouse users get hover toolbars; keyboard users can move through the sheet with the arrow
 * keys and act on the selection with shortcuts (see ShortcutsDialog).
 */
export function WorkoutEditor({ initial }: { initial: Workout }) {
  const [saved, setSaved] = useState(initial);
  const [content, setContent] = useState(() => contentOf(initial));
  const [selection, setSelection] = useState<Selection>({ kind: "workout" });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = usePersistentFlag("swimmingly:inspector-more-open");
  const [saving, startSaving] = useTransition();
  const [, startTransition] = useTransition();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const inspectorRef = useRef<HTMLElement>(null);
  /** Set when the keyboard moved the selection, so focus follows it after render. */
  const focusSelection = useRef(false);

  const dirty = JSON.stringify(content) !== JSON.stringify(contentOf(saved));
  const update = useCallback((fn: (w: WorkoutContent) => WorkoutContent) => setContent(fn), []);
  const actionsFor = useItemActions({ content, update, selection, setSelection });

  const select = useCallback(
    (s: Selection) => {
      setSelection(s);
      if (!isDesktop) setSheetOpen(true);
    },
    [isDesktop],
  );

  // Latest values for window-level handlers.
  const latest = useRef({ content, saved, dirty, saving, selection, actionsFor });
  useEffect(() => {
    latest.current = { content, saved, dirty, saving, selection, actionsFor };
  });

  const save = useCallback(() => {
    const { content: snapshot, saved: base, dirty: isDirty, saving: isSaving } = latest.current;
    if (!isDirty || isSaving) return;
    startSaving(async () => {
      const res = await saveWorkoutAction(base.id, base.version, snapshot);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setSaved(res.workout);
      // Adopt the server's normalized copy unless the user kept typing during the save.
      setContent((current) => (current === snapshot ? contentOf(res.workout) : current));
      toast.success("Saved");
    });
  }, []);

  // Keep keyboard focus on the selected row after keyboard navigation.
  useEffect(() => {
    if (!focusSelection.current) return;
    focusSelection.current = false;
    const el = document.querySelector<HTMLElement>(`[data-selection="${selectionKey(selection)}"]`);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "nearest" });
  }, [selection, content]);

  useEffect(() => {
    const keyboardSelect = (s: Selection) => {
      focusSelection.current = true;
      setSelection(s);
    };

    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      const { content: c, selection: sel, actionsFor: actions } = latest.current;

      if (mod && key === "s") {
        e.preventDefault();
        save();
        return;
      }

      // Esc from a field in the inspector returns focus to the selected row.
      if (e.key === "Escape" && isTextField(e.target) && inspectorRef.current?.contains(e.target as Node)) {
        e.preventDefault();
        keyboardSelect(sel);
        return;
      }
      if (isOwnedByControl(e.target)) return;

      const order = selectionOrder(c);
      const i = order.findIndex((s) => selectionKey(s) === selectionKey(sel));
      const itemActions = actions(sel);

      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !e.altKey && !mod && !e.shiftKey) {
        if (order.length === 0) return;
        e.preventDefault();
        const next =
          e.key === "ArrowDown"
            ? order[Math.min(order.length - 1, i + 1)]
            : i <= 0
              ? ({ kind: "workout" } as Selection)
              : order[i - 1];
        keyboardSelect(next);
      } else if (e.altKey && e.key === "ArrowUp" && itemActions?.onMoveUp) {
        e.preventDefault();
        focusSelection.current = true;
        itemActions.onMoveUp();
      } else if (e.altKey && e.key === "ArrowDown" && itemActions?.onMoveDown) {
        e.preventDefault();
        focusSelection.current = true;
        itemActions.onMoveDown();
      } else if (mod && key === "d" && itemActions?.onDuplicate) {
        e.preventDefault();
        focusSelection.current = true;
        itemActions.onDuplicate();
      } else if ((e.key === "Backspace" || e.key === "Delete") && itemActions) {
        e.preventDefault();
        focusSelection.current = true;
        itemActions.onDelete();
      } else if (e.key === "Escape" && sel.kind !== "workout") {
        e.preventDefault();
        keyboardSelect(parentSelection(sel));
      } else if (
        e.key === "Enter" &&
        // Only from the selected row (or nothing focused); Enter on another row selects it.
        (e.target === document.body || (e.target as HTMLElement).dataset.selection === selectionKey(sel))
      ) {
        // Jump into the inspector's first field.
        const field = inspectorRef.current?.querySelector<HTMLElement>("input, textarea, [role='combobox']");
        if (field) {
          e.preventDefault();
          field.focus();
        }
      } else if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const addStep = (blockId: string, purpose: Purpose) => {
    const step = edit.newIntervalStep(content.distanceUnit, purpose);
    update((w) => edit.updateBlock(w, blockId, (b) => ({ ...b, steps: [...b.steps, step] })));
    select({ kind: "step", blockId, stepId: step.id });
  };

  const inspector = (
    <Inspector
      key={selectionKey(selection)}
      content={content}
      selection={selection}
      update={update}
      onSelect={select}
      moreOpen={moreOpen}
      onMoreOpenChange={setMoreOpen}
    />
  );

  return (
    <div className="flex min-h-svh flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <PageHeader
          actions={
            <>
              <Button onClick={save} disabled={!dirty || saving} variant={dirty ? "default" : "outline"}>
                {saving ? "Saving…" : dirty ? "Save" : "Saved"}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="More actions">
                    <MoreHorizontalIcon />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => startTransition(() => duplicateWorkoutAction(saved.id))}>
                    <CopyIcon />
                    Duplicate workout
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setShortcutsOpen(true)}>
                    <KeyboardIcon />
                    Keyboard shortcuts
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
                    <Trash2Icon />
                    Delete workout
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          }
        >
          <span className="truncate font-heading text-lg font-semibold">{content.displayName || "Untitled workout"}</span>
          {dirty && !saving && <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">Unsaved changes</span>}
        </PageHeader>
        <SetSheet
          content={content}
          selection={selection}
          actionsFor={actionsFor}
          onSelect={select}
          onAddWarmup={() => {
            update((w) => ({ ...w, warmup: { ...edit.newStep(w.distanceUnit), stroke: "choice" } }));
            select({ kind: "warmup" });
          }}
          onAddCooldown={() => {
            update((w) => ({ ...w, cooldown: { ...edit.newStep(w.distanceUnit), stroke: "choice" } }));
            select({ kind: "cooldown" });
          }}
          onAddBlock={() => {
            const block = edit.newBlock(content.distanceUnit);
            update((w) => ({ ...w, blocks: [...w.blocks, block] }));
            select({ kind: "block", blockId: block.id });
          }}
          onAddStep={addStep}
        />
      </div>

      {isDesktop ? (
        <aside ref={inspectorRef} aria-label="Inspector" className="sticky top-0 h-svh w-[22rem] shrink-0 border-l bg-card">
          {inspector}
        </aside>
      ) : (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-sm">
            <SheetTitle className="sr-only">Inspector</SheetTitle>
            {inspector}
          </SheetContent>
        </Sheet>
      )}

      <DeleteWorkoutDialog
        workout={deleteOpen ? { id: saved.id, displayName: saved.displayName } : null}
        onOpenChange={setDeleteOpen}
      />
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </div>
  );
}
