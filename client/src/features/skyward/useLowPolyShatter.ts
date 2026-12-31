import { useCallback, useEffect, useRef, useState } from "react";
import { triggerLowPolyShatter } from "./LowPolyShatterOverlay";

export type ShatterPhase = "idle" | "impact" | "cracking" | "shattered" | "collapsing";

export interface TriggerShatterParams {
  id: string;
  cardEl: HTMLElement | null;
  slotEl: HTMLElement | null;
  theme: "light" | "dark";
  onComplete: () => void;
}

interface PendingShatter {
  timers: number[];
  rafId: number | null;
  onComplete: () => void;
}

function isReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.focusMode === "true") return true;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

/**
 * Coordinates the 4-phase Low-Poly Shatter & Stardust Disintegration lifecycle
 * independently per item id so rapid sequential deletes never collide.
 */
export function useLowPolyShatter() {
  const [phases, setPhases] = useState<Record<string, ShatterPhase>>({});
  const [slotHeights, setSlotHeights] = useState<Record<string, number>>({});
  const [reducedIds, setReducedIds] = useState<Record<string, boolean>>({});
  const pendingRef = useRef<Map<string, PendingShatter>>(new Map());
  const mountedRef = useRef(true);

  const clearEntryState = useCallback((id: string) => {
    if (!mountedRef.current) return;
    setPhases((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setSlotHeights((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setReducedIds((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const pendingMap = pendingRef.current;

    return () => {
      mountedRef.current = false;
      // Flush any in-flight deletes if user navigates away mid-animation.
      pendingMap.forEach((entry) => {
        for (const timer of entry.timers) window.clearTimeout(timer);
        if (entry.rafId !== null) window.cancelAnimationFrame(entry.rafId);
        entry.onComplete();
      });
      pendingMap.clear();
    };
  }, []);

  const triggerShatter = useCallback(
    ({ id, cardEl, slotEl, theme, onComplete }: TriggerShatterParams) => {
      if (pendingRef.current.has(id)) return;

      const measuredHeight = slotEl ? slotEl.getBoundingClientRect().height : null;

      if (isReducedMotion() || !cardEl) {
        const entry: PendingShatter = {
          timers: [],
          rafId: null,
          onComplete,
        };
        pendingRef.current.set(id, entry);

        if (measuredHeight !== null) {
          setSlotHeights((prev) => ({ ...prev, [id]: measuredHeight }));
        }
        setReducedIds((prev) => ({ ...prev, [id]: true }));
        setPhases((prev) => ({ ...prev, [id]: "shattered" }));

        entry.rafId = window.requestAnimationFrame(() => {
          entry.rafId = null;
          if (mountedRef.current) {
            setPhases((prev) => ({ ...prev, [id]: "collapsing" }));
          }
        });

        const doneTimer = window.setTimeout(() => {
          pendingRef.current.delete(id);
          onComplete();
          clearEntryState(id);
        }, 210);
        entry.timers.push(doneTimer);
        return;
      }

      const entry: PendingShatter = {
        timers: [],
        rafId: null,
        onComplete,
      };
      pendingRef.current.set(id, entry);

      if (measuredHeight !== null) {
        setSlotHeights((prev) => ({ ...prev, [id]: measuredHeight }));
      }
      setPhases((prev) => ({ ...prev, [id]: "impact" }));

      // Phase 2 (120ms): fracture hairline sweep right -> left + stardust setup
      const crackTimer = window.setTimeout(() => {
        if (!mountedRef.current) return;
        setPhases((prev) => ({ ...prev, [id]: "cracking" }));
        const rect = cardEl.getBoundingClientRect();
        triggerLowPolyShatter({ rect, cardEl, theme });
      }, 120);

      // Phase 3 (200ms): hide original card content as 20 polygon shards burst out
      const shatterTimer = window.setTimeout(() => {
        if (!mountedRef.current) return;
        setPhases((prev) => ({ ...prev, [id]: "shattered" }));
      }, 200);

      // Phase 4 (500ms): collapse the locked slot smoothly to 0px
      const collapseTimer = window.setTimeout(() => {
        if (!mountedRef.current) return;
        setPhases((prev) => ({ ...prev, [id]: "collapsing" }));
      }, 500);

      // Complete (850ms): commit permanent delete & clear local state
      const doneTimer = window.setTimeout(() => {
        pendingRef.current.delete(id);
        onComplete();
        clearEntryState(id);
      }, 850);

      entry.timers.push(crackTimer, shatterTimer, collapseTimer, doneTimer);
    },
    [clearEntryState],
  );

  const getPhase = useCallback(
    (id: string): ShatterPhase => phases[id] ?? "idle",
    [phases],
  );

  const getSlotHeight = useCallback(
    (id: string): number | null => slotHeights[id] ?? null,
    [slotHeights],
  );

  const isReducedCollapse = useCallback(
    (id: string): boolean => reducedIds[id] === true,
    [reducedIds],
  );

  return {
    getPhase,
    getSlotHeight,
    isReducedCollapse,
    triggerShatter,
  };
}
