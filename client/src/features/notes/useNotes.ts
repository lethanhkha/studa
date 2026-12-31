import type { Note, Tag, UpdateNoteInput } from "@studa/shared";
import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useRef, useState } from "react";
import { studaDb } from "../../lib/db/studa-db";
import {
  countArchivedNotesForScope,
  getNoteTags,
  listNotesForScope,
  updateNote,
} from "../../lib/repositories/note-repo";

const SAVE_DEBOUNCE_MS = 300;

export type NoteSaveStatus = "idle" | "saving" | "saved";

export function useNotesList(
  subjectId: string | null,
  chapterId?: string | null,
  includeArchived = false,
): Note[] | undefined {
  return useLiveQuery(async () => {
    if (!subjectId) {
      return [];
    }
    return listNotesForScope({
      subjectId,
      chapterId: chapterId ?? undefined,
      includeArchived,
    });
  }, [subjectId, chapterId, includeArchived]);
}

export function useArchivedNotesCount(
  subjectId: string | null,
  chapterId?: string | null,
): number {
  return (
    useLiveQuery(async () => {
      if (!subjectId) {
        return 0;
      }
      return countArchivedNotesForScope({
        subjectId,
        chapterId: chapterId ?? undefined,
      });
    }, [subjectId, chapterId]) ?? 0
  );
}

export function useNoteById(noteId: string | null): Note | null | undefined {
  return useLiveQuery(async () => {
    if (!noteId) {
      return null;
    }
    const note = await studaDb.notes.get(noteId);
    if (!note || note.deletedAt) {
      return null;
    }
    return note;
  }, [noteId]);
}

export function useNoteTags(noteId: string | null): Tag[] | undefined {
  return useLiveQuery(async () => {
    if (!noteId) {
      return [];
    }
    return getNoteTags(noteId);
  }, [noteId]);
}

export function useAllTags(): Tag[] | undefined {
  return useLiveQuery(async () => {
    const rows = await studaDb.tags.filter((tag) => !tag.deletedAt).toArray();
    return rows.sort((a, b) => a.name.localeCompare(b.name, "vi"));
  }, []);
}

export interface NoteEditorController {
  saveStatus: NoteSaveStatus;
  scheduleSave: (patch: UpdateNoteInput) => void;
  flushSave: () => Promise<void>;
}

export function useNoteEditor(noteId: string | null): NoteEditorController {
  const [saveStatus, setSaveStatus] = useState<NoteSaveStatus>("idle");
  const pendingRef = useRef<{ noteId: string; patch: UpdateNoteInput } | null>(null);
  const timerRef = useRef<number | null>(null);
  const saveSeqRef = useRef(0);
  const noteIdRef = useRef<string | null>(noteId);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const flushPending = useCallback(async (): Promise<void> => {
    clearTimer();
    const pending = pendingRef.current;
    if (!pending) {
      return;
    }
    pendingRef.current = null;
    const seq = ++saveSeqRef.current;
    try {
      await updateNote(pending.noteId, pending.patch);
      if (saveSeqRef.current === seq) {
        setSaveStatus("saved");
      }
    } catch {
      if (saveSeqRef.current === seq) {
        setSaveStatus("idle");
      }
    }
  }, [clearTimer]);

  const scheduleSave = useCallback(
    (patch: UpdateNoteInput) => {
      const currentNoteId = noteIdRef.current;
      if (!currentNoteId) {
        return;
      }
      const previous = pendingRef.current;
      pendingRef.current = {
        noteId: currentNoteId,
        patch:
          previous && previous.noteId === currentNoteId
            ? { ...previous.patch, ...patch }
            : { ...patch },
      };
      saveSeqRef.current += 1;
      clearTimer();
      setSaveStatus("saving");
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        void flushPending();
      }, SAVE_DEBOUNCE_MS);
    },
    [clearTimer, flushPending],
  );

  useEffect(() => {
    noteIdRef.current = noteId;
    setSaveStatus("idle");

    return () => {
      saveSeqRef.current += 1;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const pending = pendingRef.current;
      pendingRef.current = null;
      if (pending) {
        void updateNote(pending.noteId, pending.patch).catch(() => undefined);
      }
    };
  }, [noteId]);

  return {
    saveStatus,
    scheduleSave,
    flushSave: flushPending,
  };
}
