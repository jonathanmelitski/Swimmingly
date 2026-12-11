"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CopyIcon, KeyboardIcon, MoreHorizontalIcon, PanelRightCloseIcon, PanelRightOpenIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useMediaQuery } from "@/hooks/use-media-query";
import { usePersistentFlag } from "@/hooks/use-persistent-flag";
import * as edit from "@/lib/workout/edit";
import { contentOf, type Purpose, type Workout, type WorkoutContent } from "@/lib/workout/schema";
import { duplicateWorkoutAction } from "@/app/(app)/workouts/actions";
import { DeleteWorkoutDialog } from "./delete-workout-dialog";
import { Inspector } from "./inspector";
import { getItemActions } from "./item-actions";
import { blockSelection, findSelected, selectionOrder, stepSelection, type Selection } from "./selection";
import { SetSheet } from "./set-sheet";
import { ShortcutsDialog } from "./shortcuts-dialog";
import { InsightBoxes } from "./smart-swimmer/insight-box";
import { SmartSwimmerPanel } from "./smart-swimmer/smart-swimmer-panel";
import { useSmartSwimmer } from "./smart-swimmer/use-smart-swimmer";
import { useAutosave } from "./use-autosave";
import { useEditorShortcuts } from "./use-editor-shortcuts";

export function WorkoutEditor({ initial }: { initial: Workout }) {
  const [content, setContent] = useState(() => contentOf(initial));
  const [selection, setSelection] = useState<Selection>("workout");
  const [inspectorSheetOpen, setInspectorSheetOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<"inspector" | "smart">("inspector");
  const [dialog, setDialog] = useState<"delete" | "shortcuts" | null>(null);
  const [moreOpen, setMoreOpen] = usePersistentFlag("swimmingly:inspector-more-open");
  const [inspectorCollapsed, setInspectorCollapsed] = usePersistentFlag("swimmingly:inspector-collapsed");
  const [, startTransition] = useTransition();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const inspectorRef = useRef<HTMLElement>(null);

  const autosave = useAutosave(initial, content);
  const { saved, dirty } = autosave;
  const smart = useSmartSwimmer(content, setContent);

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

  useEditorShortcuts({
    content,
    selection,
    setSelection,
    actionsFor,
    save: autosave.flush,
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
    if (!(e.target as HTMLElement).closest("button, a, input, textarea, [role='toolbar'], [role='note']")) {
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

  const warningCount = smart.findings.filter((f) => f.kind === "warning").length;

  const inspector = (
    <Tabs
      value={inspectorTab}
      onValueChange={(v) => setInspectorTab(v as typeof inspectorTab)}
      className="h-full min-h-0 gap-0"
    >
      <div className="flex h-14 shrink-0 items-center border-b px-4">
        <TabsList className="w-full">
          <TabsTrigger value="inspector">Inspector</TabsTrigger>
          <TabsTrigger value="smart">
            Smart Swimmer
            {warningCount > 0 && (
              <span className="figures min-w-4 rounded-full bg-primary px-1 text-xs leading-4 text-primary-foreground">
                {warningCount}
              </span>
            )}
          </TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="inspector" className="min-h-0 flex-1">
        <Inspector
          key={selection}
          content={content}
          selection={selection}
          update={setContent}
          onSelect={select}
          more={{ open: moreOpen, onOpenChange: setMoreOpen }}
          suggestions={smart.suggestionsFor(selection)}
          onApplySuggestion={smart.apply}
          onDismissSuggestion={smart.dismiss}
        />
      </TabsContent>
      <TabsContent value="smart" className="min-h-0 flex-1">
        <SmartSwimmerPanel
          smart={smart}
          content={content}
          onSelect={setSelection}
          onOpenSuggestion={(s) => {
            setSelection(s.target);
            // Aims sit on the inspector's first layer; names and notes (except the workout's name) are in More options.
            if (s.field !== "aim" && !(s.target === "workout" && s.field === "displayName")) setMoreOpen(true);
            setInspectorTab("inspector");
          }}
        />
      </TabsContent>
    </Tabs>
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
              <SaveStatus autosave={autosave} />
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
            insightsFor={(s) => (
              <InsightBoxes
                findings={smart.findingsFor(s)}
                resolved={smart.resolvedFor(s)}
                onDismiss={smart.dismissFinding}
                onApplyChange={smart.applyChange}
              />
            )}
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

function SaveStatus({ autosave }: { autosave: ReturnType<typeof useAutosave> }) {
  const { dirty, saving, error, invalidReason } = autosave;
  if (error) {
    return (
      <span className="flex items-center gap-2 text-xs text-destructive">
        <span className="hidden max-w-64 truncate sm:inline">{error}</span>
        <Button size="sm" variant="outline" onClick={autosave.flush}>
          Retry
        </Button>
      </span>
    );
  }
  const text = saving ? "Saving…" : invalidReason ? `Not saved: ${invalidReason.toLowerCase()}` : dirty ? "Unsaved" : "Saved";
  return (
    <span role="status" className={cn("text-xs whitespace-nowrap text-muted-foreground", invalidReason && !saving && "text-destructive")}>
      {text}
    </span>
  );
}
