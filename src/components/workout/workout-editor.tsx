"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CopyIcon, KeyboardIcon, MoreHorizontalIcon, PanelRightCloseIcon, PanelRightOpenIcon, Trash2Icon } from "lucide-react";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useMediaQuery } from "@/hooks/use-media-query";
import { usePersistentFlag } from "@/hooks/use-persistent-flag";
import * as edit from "@/lib/workout/edit";
import { contentOf, type Purpose, type Workout, type WorkoutContent } from "@/lib/workout/schema";
import { duplicateWorkoutAction, saveWorkoutAction } from "@/app/(app)/workouts/actions";
import { DeleteWorkoutDialog } from "./delete-workout-dialog";
import { Inspector } from "./inspector";
import { getItemActions } from "./item-actions";
import { blockSelection, findSelected, selectionOrder, stepSelection, type Selection } from "./selection";
import { SetSheet } from "./set-sheet";
import { ShortcutsDialog } from "./shortcuts-dialog";
import { useEditorShortcuts } from "./use-editor-shortcuts";

export function WorkoutEditor({ initial }: { initial: Workout }) {
  const [saved, setSaved] = useState(initial);
  const [content, setContent] = useState(() => contentOf(initial));
  const [selection, setSelection] = useState<Selection>("workout");
  const [inspectorSheetOpen, setInspectorSheetOpen] = useState(false);
  const [dialog, setDialog] = useState<"delete" | "shortcuts" | null>(null);
  const [moreOpen, setMoreOpen] = usePersistentFlag("swimmingly:inspector-more-open");
  const [inspectorCollapsed, setInspectorCollapsed] = usePersistentFlag("swimmingly:inspector-collapsed");
  const [saving, startSaving] = useTransition();
  const [, startTransition] = useTransition();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const inspectorRef = useRef<HTMLElement>(null);

  const dirty = JSON.stringify(content) !== JSON.stringify(contentOf(saved));

  function select(s: Selection) {
    setSelection(s);
    if (!isDesktop) setInspectorSheetOpen(true);
  }

  function removeWithUndo(message: string, next: WorkoutContent) {
    const before = content;
    setContent(next);

    if (selection !== "workout" && findSelected(next, selection).kind === "workout") {
      const order = selectionOrder(before);
      const i = order.indexOf(selection);
      const neighbors = [...order.slice(i + 1), ...order.slice(0, i).reverse()];
      setSelection(neighbors.find((s) => findSelected(next, s).kind !== "workout") ?? "workout");
    }

    toast(message, { action: { label: "Undo", onClick: () => setContent(before) } });
  }

  const actionsFor = (s: Selection) =>
    getItemActions(s, { content, update: setContent, select: setSelection, remove: removeWithUndo });

  function save() {
    if (!dirty || saving) return;
    const snapshot = content;
    startSaving(async () => {
      const result = await saveWorkoutAction(saved.id, saved.version, snapshot);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setSaved(result.workout);
      setContent((current) => (current === snapshot ? contentOf(result.workout) : current));
      toast.success("Saved");
    });
  }

  useEditorShortcuts({
    content,
    selection,
    setSelection,
    actionsFor,
    save,
    inspector: inspectorRef,
    showShortcuts: () => setDialog("shortcuts"),
  });

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function deselectOnBackgroundClick(e: React.MouseEvent) {
    if (!(e.target as HTMLElement).closest("button, a, input, textarea, [role='toolbar']")) {
      setSelection("workout");
    }
  }

  function addWarmup() {
    setContent((w) => ({ ...w, warmup: { ...edit.newStep(w.distanceUnit), stroke: "choice" } }));
    select("warmup");
  }

  function addCooldown() {
    setContent((w) => ({ ...w, cooldown: { ...edit.newStep(w.distanceUnit), stroke: "choice" } }));
    select("cooldown");
  }

  function addBlock() {
    const block = edit.newBlock(content.distanceUnit);
    setContent((w) => ({ ...w, blocks: [...w.blocks, block] }));
    select(blockSelection(block.id));
  }

  function addStep(blockId: string, purpose: Purpose) {
    const step = edit.newIntervalStep(content.distanceUnit, purpose);
    setContent((w) => edit.updateBlock(w, blockId, (b) => ({ ...b, steps: [...b.steps, step] })));
    select(stepSelection(step.id));
  }

  const inspector = (
    <Inspector
      key={selection}
      content={content}
      selection={selection}
      update={setContent}
      onSelect={select}
      more={{ open: moreOpen, onOpenChange: setMoreOpen }}
    />
  );

  return (
    <div className="flex min-h-svh flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <PageHeader
          actions={
            <>
              {isDesktop && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={inspectorCollapsed ? "Show inspector" : "Hide inspector"}
                      aria-expanded={!inspectorCollapsed}
                      onClick={() => setInspectorCollapsed(!inspectorCollapsed)}
                    >
                      {inspectorCollapsed ? <PanelRightOpenIcon /> : <PanelRightCloseIcon />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{inspectorCollapsed ? "Show inspector" : "Hide inspector"}</TooltipContent>
                </Tooltip>
              )}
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
                  <DropdownMenuItem onSelect={() => setDialog("shortcuts")}>
                    <KeyboardIcon />
                    Keyboard shortcuts
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setDialog("delete")}>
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
        <div className="flex-1" onClick={deselectOnBackgroundClick}>
          <SetSheet
            content={content}
            selection={selection}
            actionsFor={actionsFor}
            onSelect={select}
            onAddWarmup={addWarmup}
            onAddCooldown={addCooldown}
            onAddBlock={addBlock}
            onAddStep={addStep}
          />
        </div>
      </div>

      {isDesktop ? (
        !inspectorCollapsed && (
          <aside ref={inspectorRef} aria-label="Inspector" className="sticky top-0 h-svh w-[22rem] shrink-0 border-l bg-card">
            {inspector}
          </aside>
        )
      ) : (
        <Sheet open={inspectorSheetOpen} onOpenChange={setInspectorSheetOpen}>
          <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-sm">
            <SheetTitle className="sr-only">Inspector</SheetTitle>
            {inspector}
          </SheetContent>
        </Sheet>
      )}

      <DeleteWorkoutDialog
        workout={dialog === "delete" ? { id: saved.id, displayName: saved.displayName } : null}
        onOpenChange={(open) => !open && setDialog(null)}
      />
      <ShortcutsDialog open={dialog === "shortcuts"} onOpenChange={(open) => !open && setDialog(null)} />
    </div>
  );
}
