import type { Chapter, Semester, Subject, SyncStatus } from "@studa/shared";
import {
  BookOpen,
  CalendarClock,
  EyeOff,
  FileText,
  FolderOpen,
  Home,
  LayoutGrid,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { ReLoginModal } from "../../features/auth/ReLoginModal";
import { CurriculumManagerView } from "../../features/curriculum/CurriculumManagerView";
import { StudyHomeView } from "../../features/home/StudyHomeView";
import { NoteEditor } from "../../features/notes/NoteEditor";
import { NoteListPanel } from "../../features/notes/NoteListPanel";
import { RemindersView } from "../../features/reminders/RemindersView";
import { useUpcomingReminderCount } from "../../features/reminders/useReminders";
import { CommandPaletteModal } from "../../features/search/CommandPaletteModal";
import { SearchTabView } from "../../features/search/SearchTabView";
import { SettingsView } from "../../features/settings/SettingsView";
import { SubjectOverviewView } from "../../features/tree/SubjectOverviewView";
import { studaDb } from "../../lib/db/studa-db";
import type { SearchResultItem } from "../../lib/search/vietnamese-search";
import {
  ChapterModal,
  ConfirmSoftDeleteModal,
  SemesterModal,
  SubjectModal,
} from "../../features/tree/HierarchyModals";
import { SemesterPicker } from "../../features/tree/SemesterPicker";
import { SubjectTree } from "../../features/tree/SubjectTree";
import {
  useAllSubjectsWithStats,
  usePendingOutboxCount,
  useSemesters,
  useSubjectTree,
  useTrashItems,
} from "../../features/tree/useHierarchy";
import { TrashView } from "../../features/trash/TrashView";
import {
  createChapter,
  createSemester,
  createSemesterAtPosition,
  createSubject,
  getChapterImpactCounts,
  getSemesterImpactCounts,
  getSubjectImpactCounts,
  softDeleteChapterCascade,
  softDeleteSemesterCascade,
  softDeleteSubjectCascade,
  updateChapter,
  updateSemester,
  updateSubject,
} from "../../lib/repositories/hierarchy-repo";
import { createNote } from "../../lib/repositories/note-repo";
import { runSyncCycle } from "../../lib/sync/sync-engine";
import { subscribeRealtimeSync } from "../../lib/sync/realtime-sync";
import { getGreetingForKha } from "../../lib/theme/skyward-helpers";
import { OrigamiCelebration } from "../../features/skyward/OrigamiCelebration";
import {
  OrigamiFxOverlay,
  findVisibleTarget,
  triggerFlyToTrash,
} from "../../features/skyward/OrigamiFxOverlay";
import { LowPolyShatterOverlay } from "../../features/skyward/LowPolyShatterOverlay";
import { SkywardSceneLoader } from "../../features/skyward/SkywardSceneLoader";
import { AnimatedTrashIcon } from "../ui/AnimatedIcons";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { GlassTooltip } from "../ui/GlassTooltip";
import { SyncPill } from "../ui/SyncPill";
import { UpdateBannerModal } from "../ui/UpdateBannerModal";
import { isNativeAndroid } from "../../lib/api/client";
import {
  checkForAppUpdate,
  openApkDownload,
  type UpdateCheckResult,
} from "../../lib/capacitor/app-updater";

type MobileTab =
  | "subjects"
  | "curriculum"
  | "notes"
  | "deadlines"
  | "search"
  | "trash"
  | "settings";
type DesktopView = "home" | "curriculum" | "workspace" | "trash" | "deadlines" | "settings";

export interface AppShellProps {
  userEmail: string;
  theme: "light" | "dark";
  onToggleTheme: (event?: MouseEvent) => void;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  onLogout: () => Promise<void>;
}

export function AppShell({
  userEmail,
  theme,
  onToggleTheme,
  focusMode,
  onToggleFocusMode,
  onLogout,
}: AppShellProps) {
  const greeting = useMemo(() => getGreetingForKha(), []);
  const [mobileTab, setMobileTab] = useState<MobileTab>("subjects");
  const [desktopView, setDesktopView] = useState<DesktopView>("home");
  const [showArchived, setShowArchived] = useState(false);

  const [selectedSemesterId, setSelectedSemesterId] = useState<string | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [reLoginOpen, setReLoginOpen] = useState(false);
  const [remoteSyncStatus, setRemoteSyncStatus] = useState<SyncStatus>("synced");
  const pendingSemesterIdRef = useRef<string | null>(null);
  const syncInFlightRef = useRef(false);
  const syncQueuedRef = useRef(false);
  const lastSilentSyncAtRef = useRef(0);
  const [availableUpdate, setAvailableUpdate] = useState<UpdateCheckResult | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const lastUpdateCheckRef = useRef<number>(0);

  const [semesterModalOpen, setSemesterModalOpen] = useState(false);
  const [editingSemester, setEditingSemester] = useState<Semester | null>(null);
  const [semesterPreset, setSemesterPreset] = useState<{
    name?: string;
    insertAfterSemesterId?: string | null;
  } | null>(null);

  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subjectTargetSemesterId, setSubjectTargetSemesterId] = useState<string | null>(null);

  const [chapterModalOpen, setChapterModalOpen] = useState(false);
  const [chapterParentSubjectId, setChapterParentSubjectId] = useState<string | null>(null);
  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);

  const [deleteDialog, setDeleteDialog] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const semesterRows = useSemesters(showArchived);
  const semesters = useMemo(() => semesterRows ?? [], [semesterRows]);
  const tree = useSubjectTree(selectedSemesterId);
  const allSubjectsStats = useAllSubjectsWithStats();
  const trashItems = useTrashItems();
  const pendingOutboxCount = usePendingOutboxCount();
  const { totalIncomplete: reminderCount, overdueCount } = useUpcomingReminderCount();

  const allSubjectsForMove = useMemo(() => {
    const semNameMap = new Map(semesters.map((s) => [s.id, s.name]));
    return (allSubjectsStats?.subjects ?? []).map((sub) => ({
      id: sub.id,
      name: sub.name,
      semesterName: semNameMap.get(sub.semesterId) ?? "Học kỳ",
    }));
  }, [allSubjectsStats?.subjects, semesters]);

  const mobileQuickSubjects = useMemo(() => {
    if ((tree?.length ?? 0) > 0) {
      return (tree ?? []).map((entry) => ({
        id: entry.subject.id,
        name: entry.subject.name,
        badge: entry.subject.code || undefined,
      }));
    }
    return allSubjectsForMove.map((s) => ({
      id: s.id,
      name: s.name,
      badge: s.semesterName,
    }));
  }, [tree, allSubjectsForMove]);

  useEffect(() => {
    const handleGlobalKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, []);

  useEffect(() => {
    if (semesters.length === 0) {
      if (pendingSemesterIdRef.current) return;
      setSelectedSemesterId(null);
      setSelectedSubjectId(null);
      setSelectedChapterId(null);
      setSelectedNoteId(null);
      return;
    }
    if (pendingSemesterIdRef.current) {
      if (semesters.some((s) => s.id === pendingSemesterIdRef.current)) {
        pendingSemesterIdRef.current = null;
      } else {
        return;
      }
    }
    if (!selectedSemesterId || !semesters.some((s) => s.id === selectedSemesterId)) {
      const preferred = semesters.find((s) => s.isCurrent) ?? semesters[0];
      setSelectedSemesterId(preferred?.id ?? null);
      setSelectedSubjectId(null);
      setSelectedChapterId(null);
      setSelectedNoteId(null);
    }
  }, [semesters, selectedSemesterId]);

  function handleSelectSearchResult(item: SearchResultItem) {
    if (item.semesterIsArchived && !showArchived) {
      pendingSemesterIdRef.current = item.semesterId;
      setShowArchived(true);
    }
    setSelectedSemesterId(item.semesterId);
    setSelectedSubjectId(item.subjectId);
    setSelectedChapterId(item.chapterId);
    setSelectedNoteId(item.noteId);
    setDesktopView("workspace");
    setMobileTab("notes");
    setSearchOpen(false);
  }

  async function handleOpenNoteById(noteId: string) {
    const note = await studaDb.notes.get(noteId);
    if (!note || note.deletedAt) return;
    const subject = await studaDb.subjects.get(note.subjectId);
    if (!subject || subject.deletedAt) return;
    const semester = await studaDb.semesters.get(subject.semesterId);
    if (!semester || semester.deletedAt) return;
    if (semester.isArchived && !showArchived) {
      pendingSemesterIdRef.current = semester.id;
      setShowArchived(true);
    }
    setSelectedSemesterId(semester.id);
    setSelectedSubjectId(subject.id);
    setSelectedChapterId(note.chapterId);
    setSelectedNoteId(note.id);
    setDesktopView("workspace");
    setMobileTab("notes");
  }

  const activeSubjectEntry =
    tree?.find((entry) => entry.subject.id === selectedSubjectId) ?? null;
  const activeChapter =
    activeSubjectEntry?.chapters.find((ch) => ch.id === selectedChapterId) ?? null;

  const syncStatus: SyncStatus =
    remoteSyncStatus === "auth_required" ||
    remoteSyncStatus === "syncing" ||
    remoteSyncStatus === "conflict"
      ? remoteSyncStatus
      : pendingOutboxCount > 0
        ? "offline"
        : remoteSyncStatus;

  async function triggerSync(options?: { silent?: boolean }) {
    if (syncInFlightRef.current) {
      syncQueuedRef.current = true;
      return;
    }
    syncInFlightRef.current = true;
    if (!options?.silent) {
      setRemoteSyncStatus("syncing");
    }
    try {
      const result = await runSyncCycle();
      setRemoteSyncStatus(result.status);
    } finally {
      syncInFlightRef.current = false;
      if (syncQueuedRef.current) {
        syncQueuedRef.current = false;
        void triggerSync({ silent: true });
      }
    }
  }

  useEffect(() => {
    void triggerSync();
    const handleOnline = () => {
      void triggerSync();
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, []);

  const isAuthRequired = remoteSyncStatus === "auth_required";

  useEffect(() => {
    if (isAuthRequired) return;

    const requestSilentSync = () => {
      const now = Date.now();
      if (now - lastSilentSyncAtRef.current < 2500) return;
      lastSilentSyncAtRef.current = now;
      void triggerSync({ silent: true });
    };

    const unsubscribe = subscribeRealtimeSync({
      onSyncEvent: () => void triggerSync({ silent: true }),
      onAuthRequired: () => setRemoteSyncStatus("auth_required"),
    });

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        requestSilentSync();
      }
    };
    const handleFocus = () => {
      requestSilentSync();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void triggerSync({ silent: true });
      }
    }, 30_000);

    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
      window.clearInterval(intervalId);
    };
  }, [isAuthRequired]);

  useEffect(() => {
    if (!isNativeAndroid()) return;

    let cancelled = false;

    const runUpdateCheck = async () => {
      lastUpdateCheckRef.current = Date.now();
      const res = await checkForAppUpdate();
      if (cancelled) return;
      if (res?.hasUpdate) {
        setAvailableUpdate(res);
        setUpdateDismissed(false);
      }
    };

    void runUpdateCheck();

    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastUpdateCheckRef.current < 30 * 60 * 1000) return;
      void runUpdateCheck();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // Auto-sync background debounce when local outbox has pending changes
  useEffect(() => {
    if (pendingOutboxCount === 0) return;
    if (remoteSyncStatus === "auth_required" || remoteSyncStatus === "syncing") return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const timer = window.setTimeout(() => {
      void triggerSync();
    }, 800);
    return () => window.clearTimeout(timer);
  }, [pendingOutboxCount, remoteSyncStatus]);

  async function requestDeleteSemester(semester: Semester) {
    const counts = await getSemesterImpactCounts(semester.id);
    setDeleteDialog({
      title: `Chuyển "${semester.name}" vào Thùng rác?`,
      message: `Học kỳ này cùng ${counts.subjectsCount} môn học, ${counts.chaptersCount} chương và ${counts.notesCount} ghi chú sẽ được giữ an toàn trong Thùng rác 30 ngày.`,
      onConfirm: async () => {
        triggerFlyToTrash(null);
        await softDeleteSemesterCascade(semester.id);
        if (selectedSemesterId === semester.id) {
          setSelectedSemesterId(null);
          setSelectedSubjectId(null);
          setSelectedChapterId(null);
          setSelectedNoteId(null);
        }
      },
    });
  }

  async function requestDeleteSubject(subject: Subject) {
    const originRect =
      findVisibleTarget(`[data-subject-id="${subject.id}"]`)?.getBoundingClientRect() ?? null;
    const counts = await getSubjectImpactCounts(subject.id);
    setDeleteDialog({
      title: `Chuyển "${subject.name}" vào Thùng rác?`,
      message: `Môn học này cùng ${counts.chaptersCount} chương và ${counts.notesCount} ghi chú sẽ được giữ an toàn trong Thùng rác 30 ngày.`,
      onConfirm: async () => {
        triggerFlyToTrash(originRect);
        await softDeleteSubjectCascade(subject.id);
        if (selectedSubjectId === subject.id) {
          setSelectedSubjectId(null);
          setSelectedChapterId(null);
          setSelectedNoteId(null);
        }
      },
    });
  }

  async function requestDeleteChapter(chapter: Chapter) {
    const originRect =
      findVisibleTarget(`[data-chapter-id="${chapter.id}"]`)?.getBoundingClientRect() ?? null;
    const counts = await getChapterImpactCounts(chapter.id);
    setDeleteDialog({
      title: `Chuyển "${chapter.title}" vào Thùng rác?`,
      message: `Chương này cùng ${counts.notesCount} ghi chú sẽ được giữ an toàn trong Thùng rác 30 ngày.`,
      onConfirm: async () => {
        triggerFlyToTrash(originRect);
        await softDeleteChapterCascade(chapter.id);
        if (selectedChapterId === chapter.id) {
          setSelectedChapterId(null);
          setSelectedNoteId(null);
        }
      },
    });
  }

  async function handleCreateNote() {
    if (!selectedSubjectId) return;
    const created = await createNote({
      subjectId: selectedSubjectId,
      chapterId: selectedChapterId,
    });
    setSelectedNoteId(created.id);
    setDesktopView("workspace");
  }

  function renderHierarchyPanel(isMobile: boolean) {
    return (
      <>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileTab("curriculum")}
            className="w-full h-10 px-3 mb-3 rounded-[10px] flex items-center justify-center gap-2 text-[12px] font-semibold cursor-pointer"
            style={{
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent-primary)",
              border: "1px solid var(--accent-primary)",
            }}
          >
            <LayoutGrid className="w-4 h-4" strokeWidth={1.7} />
            Quản lý toàn bộ Học kỳ &amp; Môn (Kéo thả / HK3)
          </button>
        ) : null}

        <div className="mb-3">
          <SemesterPicker
            semesters={semesters}
            selectedId={selectedSemesterId}
            showArchived={showArchived}
            onSelect={(id) => {
              setSelectedSemesterId(id);
              setSelectedSubjectId(null);
              setSelectedChapterId(null);
              setSelectedNoteId(null);
              setDesktopView("workspace");
            }}
            onToggleShowArchived={() => setShowArchived((prev) => !prev)}
            onCreate={() => {
              setEditingSemester(null);
              setSemesterPreset(null);
              setSemesterModalOpen(true);
            }}
            onToggleArchive={async (sem) => {
              await updateSemester(sem.id, { isArchived: !sem.isArchived });
            }}
            onSetCurrent={async (sem) => {
              await updateSemester(sem.id, { isCurrent: true });
            }}
          />
        </div>

        <div className="flex items-center justify-between px-1.5 pt-1 pb-1.5" data-subjects-target="true">
          <span
            className="text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Môn học
          </span>
          {selectedSemesterId ? (
            <button
              type="button"
              onClick={() => {
                setEditingSubject(null);
                setSubjectModalOpen(true);
              }}
              className="p-1 rounded-[6px] cursor-pointer"
              style={{ color: "var(--text-muted)" }}
              title="Thêm môn học"
              aria-label="Thêm môn học"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          ) : null}
        </div>

        <SubjectTree
          tree={tree}
          hasSemester={Boolean(selectedSemesterId)}
          selectedSubjectId={selectedSubjectId}
          selectedChapterId={selectedChapterId}
          onSelectSubject={(subjectId) => {
            setSelectedSubjectId(subjectId);
            setSelectedChapterId(null);
            setSelectedNoteId(null);
            setDesktopView("workspace");
            if (isMobile) {
              setMobileTab("notes");
            }
          }}
          onSelectChapter={(subjectId, chapterId) => {
            setSelectedSubjectId(subjectId);
            setSelectedChapterId(chapterId);
            setSelectedNoteId(null);
            setDesktopView("workspace");
            if (isMobile) {
              setMobileTab("notes");
            }
          }}
          onCreateSubject={() => {
            setEditingSubject(null);
            setSubjectModalOpen(true);
          }}
          onEditSubject={(subject) => {
            setEditingSubject(subject);
            setSubjectModalOpen(true);
          }}
          onDeleteSubject={requestDeleteSubject}
          onCreateChapter={(subjectId) => {
            setChapterParentSubjectId(subjectId);
            setEditingChapter(null);
            setChapterModalOpen(true);
          }}
          onEditChapter={(chapter) => {
            setChapterParentSubjectId(chapter.subjectId);
            setEditingChapter(chapter);
            setChapterModalOpen(true);
          }}
          onDeleteChapter={requestDeleteChapter}
        />
      </>
    );
  }

  const desktopNoteActive =
    desktopView === "workspace" && selectedNoteId !== null && activeSubjectEntry !== null;
  const mobileNoteActive =
    mobileTab === "notes" && selectedNoteId !== null && activeSubjectEntry !== null;

  const cameraShift =
    desktopView === "home"
      ? 0
      : desktopView === "curriculum"
        ? 0.65
        : desktopView === "workspace"
          ? -0.45
          : desktopView === "deadlines"
            ? 0.4
            : desktopView === "trash"
              ? -0.6
              : 0.25;

  return (
    <div
      className={`relative h-full w-full flex flex-col md:flex-row overflow-hidden ${
        focusMode ? "" : "skyward-sky-backdrop"
      }`}
      style={{
        backgroundColor: focusMode ? "var(--bg-canvas)" : undefined,
        color: "var(--text-primary)",
      }}
    >
      {/* Single Persistent Full-Page 3D Origami Sky Backdrop */}
      <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
        <SkywardSceneLoader
          variant="workspace"
          theme={theme}
          disabled={focusMode}
          cameraShift={cameraShift}
        />
      </div>
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(var(--dot-color) 1.25px, transparent 1.25px)",
          backgroundSize: "26px 26px",
          opacity: 0.42,
        }}
        aria-hidden="true"
      />

      {/* Mobile Top Bar */}
      <header
        className="relative z-10 flex md:hidden items-center justify-between gap-2 min-h-14 shrink-0 glass-sidebar"
        style={{
          borderBottom: "1px solid var(--glass-border-subtle)",
          minHeight: "calc(3.5rem + env(safe-area-inset-top, 0px))",
          paddingTop: "env(safe-area-inset-top, 0px)",
          paddingLeft: "max(0.75rem, env(safe-area-inset-left, 0px))",
          paddingRight: "max(0.75rem, env(safe-area-inset-right, 0px))",
        }}
      >
        <div className="flex items-center gap-1.5 shrink-0">
          <BookOpen
            className="w-5 h-5"
            style={{ color: "var(--accent-primary)" }}
            strokeWidth={1.5}
          />
          <span className="text-[16px] font-bold tracking-tight">Studa</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (syncStatus === "auth_required") {
                setReLoginOpen(true);
              } else {
                void triggerSync();
              }
            }}
            className="cursor-pointer bg-transparent border-0 p-0 shrink-0"
            aria-label="Đồng bộ dữ liệu"
          >
            <SyncPill status={syncStatus} pendingCount={pendingOutboxCount} compact />
          </button>
          <button
            type="button"
            data-trash-target="true"
            onClick={() => setMobileTab("trash")}
            className="w-8 h-8 relative flex items-center justify-center rounded-[8px] cursor-pointer"
            style={{
              backgroundColor:
                mobileTab === "trash"
                  ? "color-mix(in srgb, var(--status-danger) 15%, transparent)"
                  : "transparent",
              color: "var(--status-danger)",
            }}
            aria-label="Mở thùng rác"
          >
            <Trash2 className="w-4 h-4" strokeWidth={1.5} />
            {(trashItems?.length ?? 0) > 0 ? (
              <span
                className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-1 rounded-full text-[9px] font-mono-num flex items-center justify-center"
                style={{
                  backgroundColor: "var(--status-danger)",
                  color: "#FFFFFF",
                }}
              >
                {(trashItems?.length ?? 0) > 99 ? "99+" : trashItems?.length}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            onClick={onToggleFocusMode}
            className="w-8 h-8 flex items-center justify-center rounded-[8px] cursor-pointer"
            style={{
              color: focusMode ? "var(--text-muted)" : "var(--coral-punch)",
            }}
            title={focusMode ? "Bật hiệu ứng 3D Origami" : "Chế độ Tập trung (tắt 3D)"}
            aria-label={focusMode ? "Bật hiệu ứng 3D" : "Tắt hiệu ứng 3D"}
          >
            {focusMode ? (
              <EyeOff className="w-4 h-4" strokeWidth={1.6} />
            ) : (
              <Sparkles className="w-4 h-4" strokeWidth={1.6} />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-8 h-8 flex items-center justify-center rounded-[8px] cursor-pointer"
            style={{ color: "var(--text-secondary)" }}
            aria-label="Đổi giao diện Sáng / Tối"
          >
            {theme === "light" ? (
              <Moon className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <Sun className="w-4 h-4" strokeWidth={1.5} />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("settings")}
            className="w-8 h-8 flex items-center justify-center rounded-[8px] cursor-pointer"
            style={{
              backgroundColor:
                mobileTab === "settings" ? "var(--accent-soft)" : "transparent",
              color:
                mobileTab === "settings" ? "var(--accent-primary)" : "var(--text-secondary)",
            }}
            aria-label="Cài đặt"
          >
            <Settings className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </header>

      {/* Desktop Left Sidebar */}
      <aside
        className="relative z-10 hidden md:flex flex-col w-[264px] shrink-0 h-full glass-sidebar"
        style={{
          borderRight: "1px solid var(--glass-border-subtle)",
        }}
      >
        <div className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen
              className="w-5 h-5"
              style={{ color: "var(--accent-primary)" }}
              strokeWidth={1.75}
            />
            <span className="text-[16px] font-bold tracking-tight">Studa</span>
          </div>
          <div className="flex items-center gap-1">
            <GlassTooltip
              label={focusMode ? "Bật hiệu ứng 3D Origami" : "Chế độ Tập trung (tắt 3D)"}
              side="bottom"
            >
              <button
                type="button"
                onClick={onToggleFocusMode}
                className="p-1.5 rounded-[8px] cursor-pointer"
                style={{
                  color: focusMode ? "var(--text-muted)" : "var(--coral-punch)",
                  backgroundColor: focusMode ? "transparent" : "var(--coral-soft)",
                }}
                aria-label={focusMode ? "Bật hiệu ứng 3D" : "Tắt hiệu ứng 3D"}
              >
                {focusMode ? (
                  <EyeOff className="w-4 h-4" strokeWidth={1.6} />
                ) : (
                  <Sparkles className="w-4 h-4" strokeWidth={1.6} />
                )}
              </button>
            </GlassTooltip>
            <GlassTooltip
              label={theme === "light" ? "Chuyển sang giao diện Tối" : "Chuyển sang giao diện Sáng"}
              side="bottom"
            >
              <button
                type="button"
                onClick={onToggleTheme}
                className="group p-1.5 rounded-[8px] cursor-pointer"
                style={{ color: "var(--text-secondary)" }}
                aria-label="Đổi giao diện Sáng / Tối"
              >
                {theme === "light" ? (
                  <Moon className="w-4 h-4 icon-sun-moon" strokeWidth={1.6} />
                ) : (
                  <Sun className="w-4 h-4 icon-sun-moon" strokeWidth={1.6} />
                )}
              </button>
            </GlassTooltip>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 flex flex-col">
          <button
            type="button"
            onClick={() => setDesktopView("home")}
            className="group h-9 px-2.5 mb-1.5 rounded-[10px] flex items-center gap-2 text-[13px] font-semibold cursor-pointer shrink-0 transition-colors"
            style={{
              backgroundColor:
                desktopView === "home" ? "var(--accent-soft)" : "transparent",
              color:
                desktopView === "home"
                  ? "var(--accent-primary)"
                  : "var(--text-secondary)",
              border: `1px solid ${desktopView === "home" ? "var(--accent-primary)" : "transparent"}`,
            }}
          >
            <Home className="w-4 h-4 icon-bounce" strokeWidth={1.65} />
            Bàn học
          </button>

          <button
            type="button"
            onClick={() => setDesktopView("curriculum")}
            className="group h-9 px-2.5 mb-3 rounded-[10px] flex items-center gap-2 text-[13px] font-semibold cursor-pointer shrink-0 transition-colors"
            style={{
              backgroundColor:
                desktopView === "curriculum" ? "var(--accent-soft)" : "transparent",
              color:
                desktopView === "curriculum"
                  ? "var(--accent-primary)"
                  : "var(--text-secondary)",
              border: `1px solid ${desktopView === "curriculum" ? "var(--accent-primary)" : "transparent"}`,
            }}
          >
            <LayoutGrid className="w-4 h-4 icon-bounce" strokeWidth={1.65} />
            Chương trình &amp; Môn
          </button>

          {renderHierarchyPanel(false)}

          <div className="mt-5 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => setDesktopView("deadlines")}
              className="group h-9 px-2.5 rounded-[6px] flex items-center justify-between text-[13px] font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  desktopView === "deadlines" ? "var(--accent-soft)" : "transparent",
                color:
                  desktopView === "deadlines"
                    ? "var(--accent-primary)"
                    : "var(--text-secondary)",
              }}
            >
              <span className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 icon-bell" strokeWidth={1.5} />
                Deadline &amp; Ôn tập
              </span>
              <span
                className="text-[11px] font-mono-num px-1.5 py-0.5 rounded-full"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  color: overdueCount > 0 ? "var(--status-danger)" : "var(--text-muted)",
                }}
              >
                {reminderCount}
              </span>
            </button>
            <button
              type="button"
              data-trash-target="true"
              onClick={() => setDesktopView("trash")}
              className="group h-9 px-2.5 rounded-[6px] flex items-center justify-between text-[13px] font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  desktopView === "trash"
                    ? "color-mix(in srgb, var(--status-danger) 15%, transparent)"
                    : "transparent",
                border:
                  desktopView === "trash"
                    ? "1px solid color-mix(in srgb, var(--status-danger) 35%, transparent)"
                    : "1px solid transparent",
                color: "var(--status-danger)",
              }}
            >
              <span className="flex items-center gap-2">
                <AnimatedTrashIcon className="w-4 h-4" />
                Thùng rác
              </span>
              {(trashItems?.length ?? 0) > 0 ? (
                <span
                  className="text-[11px] font-mono-num px-1.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor: "color-mix(in srgb, var(--status-danger) 16%, transparent)",
                    color: "var(--status-danger)",
                  }}
                >
                  {trashItems?.length}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => setDesktopView("settings")}
              className="group h-9 px-2.5 rounded-[6px] flex items-center gap-2 text-[13px] font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  desktopView === "settings" ? "var(--accent-soft)" : "transparent",
                color:
                  desktopView === "settings"
                    ? "var(--accent-primary)"
                    : "var(--text-secondary)",
              }}
            >
              <Settings
                className={`w-4 h-4 icon-gear ${
                  desktopView === "settings" ? "icon-gear-active" : ""
                }`}
                strokeWidth={1.5}
              />
              Cài đặt
            </button>
          </div>
        </nav>

        <div
          className="p-3 flex flex-col gap-2"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <button
            type="button"
            onClick={() => {
              if (syncStatus === "auth_required") {
                setReLoginOpen(true);
              } else {
                void triggerSync();
              }
            }}
            className="cursor-pointer bg-transparent border-0 p-0"
            aria-label="Đồng bộ dữ liệu"
          >
            <SyncPill status={syncStatus} pendingCount={pendingOutboxCount} />
          </button>
          <div className="flex items-center justify-between gap-2 px-1">
            <span
              className="text-[12px] truncate"
              style={{ color: "var(--text-muted)" }}
              title={userEmail}
            >
              {userEmail}
            </span>
            <GlassTooltip label="Đăng xuất">
              <button
                type="button"
                onClick={onLogout}
                className="p-1.5 rounded-[6px] cursor-pointer shrink-0"
                style={{ color: "var(--text-muted)" }}
                aria-label="Đăng xuất"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </GlassTooltip>
          </div>
        </div>
      </aside>

      {/* Desktop Middle Column */}
      {desktopView === "workspace" ? (
        <section
          className="relative z-10 hidden md:flex flex-col w-[290px] shrink-0 h-full glass-panel"
          style={{
            borderTop: "none",
            borderBottom: "none",
            borderLeft: "none",
            borderRight: "1px solid var(--glass-border-subtle)",
          }}
        >
          <div
            className="p-3 shrink-0"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="w-full h-9 px-3 rounded-[8px] flex items-center justify-between text-[13px] cursor-pointer"
              style={{
                backgroundColor: "var(--glass-control-bg)",
                color: "var(--text-secondary)",
                border: "1px solid var(--glass-border-subtle)",
              }}
            >
              <span className="flex items-center gap-2">
                <Search className="w-4 h-4" strokeWidth={1.5} />
                Tìm nhanh...
              </span>
              <kbd className="font-mono-num text-[11px]">Ctrl+K</kbd>
            </button>
          </div>

          <NoteListPanel
            subject={activeSubjectEntry?.subject ?? null}
            chapter={activeChapter}
            chapters={activeSubjectEntry?.chapters ?? []}
            selectedNoteId={selectedNoteId}
            onSelectNote={(noteId) => setSelectedNoteId(noteId)}
            onCreateNote={() => {
              void handleCreateNote();
            }}
            onOpenSubjectOverview={() => {
              setSelectedNoteId(null);
              setSelectedChapterId(null);
              setDesktopView("workspace");
            }}
            onNoteDeleted={(noteId) => {
              if (selectedNoteId === noteId) {
                setSelectedNoteId(null);
              }
            }}
          />
        </section>
      ) : null}

      {/* Main Content Area */}
      <main
        className="relative z-10 flex-1 min-w-0 h-full overflow-hidden flex flex-col bg-transparent"
      >
        {/* Note editor (shared desktop/mobile instance) */}
        {(desktopNoteActive || mobileNoteActive) && selectedNoteId && activeSubjectEntry ? (
          <div
            className={`${mobileNoteActive ? "flex" : "hidden"} ${
              desktopNoteActive ? "md:flex" : "md:hidden"
            } flex-1 min-h-0 flex-col`}
          >
            <NoteEditor
              key={selectedNoteId}
              noteId={selectedNoteId}
              subjectName={activeSubjectEntry.subject.name}
              chapters={activeSubjectEntry.chapters}
              theme={theme}
              focusMode={focusMode}
              allSubjects={allSubjectsForMove}
              onOpenSubjectOverview={() => {
                setSelectedNoteId(null);
                setSelectedChapterId(null);
                setDesktopView("workspace");
              }}
              onOpenChapterOverview={(chapterId) => {
                setSelectedNoteId(null);
                setSelectedChapterId(chapterId);
                setDesktopView("workspace");
              }}
              onMovedToSubject={(targetSubjectId, movedNoteId) => {
                const targetSub = allSubjectsStats?.subjects.find((s) => s.id === targetSubjectId);
                if (targetSub) {
                  setSelectedSemesterId(targetSub.semesterId);
                  setSelectedSubjectId(targetSub.id);
                  setSelectedChapterId(null);
                  setSelectedNoteId(movedNoteId);
                }
              }}
              onOpenConflictSource={(sourceId) => {
                void handleOpenNoteById(sourceId);
              }}
              onBack={() => setSelectedNoteId(null)}
              onDeleted={() => setSelectedNoteId(null)}
            />
          </div>
        ) : null}

        {/* Desktop Views */}
        {!desktopNoteActive ? (
          <div
            key={`${desktopView}-${selectedSubjectId ?? "none"}`}
            className="hidden md:flex flex-1 min-h-0 flex-col items-center justify-center overflow-y-auto bg-transparent motion-view-enter"
          >
            {desktopView === "home" ? (
              <StudyHomeView
                activeSemesterId={selectedSemesterId}
                theme={theme}
                focusMode={focusMode}
                onOpenSearch={() => setSearchOpen(true)}
                onCreateSemester={() => {
                  setEditingSemester(null);
                  setSemesterModalOpen(true);
                }}
                onCreateSubject={() => {
                  setEditingSubject(null);
                  setSubjectModalOpen(true);
                }}
                onOpenSubject={(subjectId) => {
                  setSelectedSubjectId(subjectId);
                  setSelectedChapterId(null);
                  setDesktopView("workspace");
                }}
                onOpenNote={(noteId) => {
                  void handleOpenNoteById(noteId);
                }}
                onOpenDeadlines={() => setDesktopView("deadlines")}
                onQuickStartCreated={(result) => {
                  setSelectedSemesterId(result.semesterId);
                  setSelectedSubjectId(result.firstSubjectId);
                  setSelectedChapterId(result.firstChapterId);
                  setSelectedNoteId(result.firstNoteId);
                  setDesktopView("workspace");
                }}
              />
            ) : desktopView === "curriculum" ? (
              <CurriculumManagerView
                semesters={semesters}
                showArchived={showArchived}
                onToggleShowArchived={() => setShowArchived((prev) => !prev)}
                theme={theme}
                focusMode={focusMode}
                onCreateSemester={(preset) => {
                  setEditingSemester(null);
                  setSemesterPreset(preset ?? null);
                  setSemesterModalOpen(true);
                }}
                onEditSemester={(semester) => {
                  setEditingSemester(semester);
                  setSemesterPreset(null);
                  setSemesterModalOpen(true);
                }}
                onDeleteSemester={(semester) => void requestDeleteSemester(semester)}
                onCreateSubject={(semesterId) => {
                  setEditingSubject(null);
                  setSubjectTargetSemesterId(semesterId);
                  setSubjectModalOpen(true);
                }}
                onEditSubject={(subject) => {
                  setEditingSubject(subject);
                  setSubjectTargetSemesterId(subject.semesterId);
                  setSubjectModalOpen(true);
                }}
                onDeleteSubject={(subject) => void requestDeleteSubject(subject)}
                onOpenSubject={(semesterId, subjectId) => {
                  setSelectedSemesterId(semesterId);
                  setSelectedSubjectId(subjectId);
                  setSelectedChapterId(null);
                  setSelectedNoteId(null);
                  setDesktopView("workspace");
                }}
              />
            ) : desktopView === "trash" ? (
              <TrashView items={trashItems} theme={theme} focusMode={focusMode} />
            ) : desktopView === "deadlines" ? (
              <RemindersView
                theme={theme}
                focusMode={focusMode}
                onOpenNote={(noteId) => void handleOpenNoteById(noteId)}
              />
            ) : desktopView === "settings" ? (
              <SettingsView
                userEmail={userEmail}
                theme={theme}
                focusMode={focusMode}
                syncStatus={syncStatus}
                pendingOutboxCount={pendingOutboxCount}
                onToggleTheme={onToggleTheme}
                onToggleFocusMode={onToggleFocusMode}
                onTriggerSync={() => void triggerSync()}
                onLogout={onLogout}
              />
            ) : activeSubjectEntry ? (
              <SubjectOverviewView
                subject={activeSubjectEntry.subject}
                chapters={activeSubjectEntry.chapters}
                activeChapter={activeChapter}
                theme={theme}
                focusMode={focusMode}
                onCreateNote={() => {
                  void handleCreateNote();
                }}
                onCreateChapter={() => {
                  setChapterParentSubjectId(activeSubjectEntry.subject.id);
                  setEditingChapter(null);
                  setChapterModalOpen(true);
                }}
                onSelectChapter={(chapterId) => {
                  setSelectedChapterId(chapterId);
                }}
                onOpenNote={(noteId) => {
                  setSelectedNoteId(noteId);
                }}
                onOpenDeadlines={() => setDesktopView("deadlines")}
              />
            ) : (
              <EmptyState
                icon={BookOpen}
                theme={theme}
                focusMode={focusMode}
                title={greeting.greeting}
                description={
                  selectedSemesterId
                    ? greeting.subline
                    : "Bắt đầu bằng việc tạo học kỳ đầu tiên (ví dụ: HK1 2026-2027) để máy bay giấy dẫn lối."
                }
                action={
                  !selectedSemesterId ? (
                    <Button
                      variant="primary"
                      onClick={() => {
                        setEditingSemester(null);
                        setSemesterModalOpen(true);
                      }}
                    >
                      <Plus className="w-4 h-4" strokeWidth={1.5} />
                      Tạo học kỳ đầu tiên
                    </Button>
                  ) : undefined
                }
              />
            )}
          </div>
        ) : null}

        {/* Mobile Tab Views */}
        {!mobileNoteActive ? (
          <div
            className={
              mobileTab === "notes" ||
              mobileTab === "trash" ||
              mobileTab === "deadlines" ||
              mobileTab === "curriculum" ||
              mobileTab === "settings"
                ? "flex md:hidden flex-1 min-h-0 flex-col overflow-hidden bg-transparent"
                : "flex md:hidden flex-1 min-h-0 flex-col p-4 overflow-y-auto bg-transparent"
            }
          >
            {mobileTab === "subjects" ? (
              renderHierarchyPanel(true)
            ) : mobileTab === "curriculum" ? (
              <CurriculumManagerView
                semesters={semesters}
                showArchived={showArchived}
                onToggleShowArchived={() => setShowArchived((prev) => !prev)}
                theme={theme}
                focusMode={focusMode}
                onBack={() => setMobileTab("subjects")}
                onCreateSemester={(preset) => {
                  setEditingSemester(null);
                  setSemesterPreset(preset ?? null);
                  setSemesterModalOpen(true);
                }}
                onEditSemester={(semester) => {
                  setEditingSemester(semester);
                  setSemesterPreset(null);
                  setSemesterModalOpen(true);
                }}
                onDeleteSemester={(semester) => void requestDeleteSemester(semester)}
                onCreateSubject={(semesterId) => {
                  setEditingSubject(null);
                  setSubjectTargetSemesterId(semesterId);
                  setSubjectModalOpen(true);
                }}
                onEditSubject={(subject) => {
                  setEditingSubject(subject);
                  setSubjectTargetSemesterId(subject.semesterId);
                  setSubjectModalOpen(true);
                }}
                onDeleteSubject={(subject) => void requestDeleteSubject(subject)}
                onOpenSubject={(semesterId, subjectId) => {
                  setSelectedSemesterId(semesterId);
                  setSelectedSubjectId(subjectId);
                  setSelectedChapterId(null);
                  setSelectedNoteId(null);
                  setDesktopView("workspace");
                  setMobileTab("notes");
                }}
              />
            ) : mobileTab === "trash" ? (
              <TrashView items={trashItems} theme={theme} focusMode={focusMode} />
            ) : mobileTab === "deadlines" ? (
              <RemindersView
                theme={theme}
                focusMode={focusMode}
                onOpenNote={(noteId) => void handleOpenNoteById(noteId)}
              />
            ) : mobileTab === "search" ? (
              <SearchTabView onSelectResult={handleSelectSearchResult} />
            ) : mobileTab === "settings" ? (
              <SettingsView
                userEmail={userEmail}
                theme={theme}
                focusMode={focusMode}
                syncStatus={syncStatus}
                pendingOutboxCount={pendingOutboxCount}
                onToggleTheme={onToggleTheme}
                onToggleFocusMode={onToggleFocusMode}
                onTriggerSync={() => void triggerSync()}
                onLogout={onLogout}
              />
            ) : (
              <NoteListPanel
                subject={activeSubjectEntry?.subject ?? null}
                chapter={activeChapter}
                chapters={activeSubjectEntry?.chapters ?? []}
                selectedNoteId={selectedNoteId}
                onSelectNote={(noteId) => setSelectedNoteId(noteId)}
                onCreateNote={() => {
                  void handleCreateNote();
                }}
                quickSubjects={mobileQuickSubjects}
                onQuickSelectSubject={(subjectId) => {
                  const found = allSubjectsStats?.subjects.find((s) => s.id === subjectId);
                  if (found && found.semesterId !== selectedSemesterId) {
                    setSelectedSemesterId(found.semesterId);
                  }
                  setSelectedSubjectId(subjectId);
                  setSelectedChapterId(null);
                  setSelectedNoteId(null);
                  setDesktopView("workspace");
                }}
                onNoteDeleted={(noteId) => {
                  if (selectedNoteId === noteId) {
                    setSelectedNoteId(null);
                  }
                }}
              />
            )}
          </div>
        ) : null}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="relative z-10 flex md:hidden items-center justify-around min-h-16 shrink-0 glass-sidebar"
        style={{
          borderTop: "1px solid var(--glass-border-subtle)",
          minHeight: "calc(4rem + env(safe-area-inset-bottom, 0px))",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
          paddingLeft: "env(safe-area-inset-left, 0px)",
          paddingRight: "env(safe-area-inset-right, 0px)",
        }}
        aria-label="Điều hướng chính"
      >
        {(
          [
            { id: "subjects", label: "Môn học", Icon: FolderOpen },
            { id: "notes", label: "Ghi chú", Icon: FileText },
            { id: "deadlines", label: "Deadline", Icon: CalendarClock },
            { id: "search", label: "Tìm kiếm", Icon: Search },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = mobileTab === id;
          return (
            <button
              key={id}
              type="button"
              data-subjects-target={id === "subjects" ? true : undefined}
              onClick={() => setMobileTab(id)}
              className="flex flex-col items-center justify-center gap-1 min-w-[64px] min-h-[44px] text-[12px] font-medium cursor-pointer rounded-[10px]"
              style={{ color: active ? "var(--accent-primary)" : "var(--text-muted)" }}
            >
              <span className="relative">
                <Icon className="w-5 h-5" strokeWidth={1.5} />
                {id === "deadlines" && reminderCount > 0 ? (
                  <span
                    className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono-num flex items-center justify-center"
                    style={{
                      backgroundColor:
                        overdueCount > 0 ? "var(--status-danger)" : "var(--accent-primary)",
                      color: "#FFFFFF",
                    }}
                  >
                    {reminderCount > 99 ? "99+" : reminderCount}
                  </span>
                ) : null}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Hierarchy & Soft-Delete Modals */}
      <SemesterModal
        open={semesterModalOpen}
        initial={editingSemester}
        defaultName={semesterPreset?.name}
        onClose={() => {
          setSemesterModalOpen(false);
          setSemesterPreset(null);
        }}
        onSubmit={async (values) => {
          if (editingSemester) {
            await updateSemester(editingSemester.id, values);
          } else if (semesterPreset?.insertAfterSemesterId) {
            const created = await createSemesterAtPosition(
              values,
              semesterPreset.insertAfterSemesterId,
            );
            if (created.isCurrent || !selectedSemesterId) {
              setSelectedSemesterId(created.id);
            }
          } else {
            const created = await createSemester(values);
            setSelectedSemesterId(created.id);
          }
          setSemesterPreset(null);
        }}
      />

      <SubjectModal
        open={subjectModalOpen}
        initial={editingSubject}
        onClose={() => {
          setSubjectModalOpen(false);
          setSubjectTargetSemesterId(null);
        }}
        onSubmit={async (values) => {
          const targetSemId = subjectTargetSemesterId ?? selectedSemesterId;
          if (editingSubject) {
            await updateSubject(editingSubject.id, values);
          } else if (targetSemId) {
            const created = await createSubject({
              semesterId: targetSemId,
              ...values,
            });
            setSelectedSemesterId(targetSemId);
            setSelectedSubjectId(created.id);
          }
          setSubjectTargetSemesterId(null);
        }}
      />

      <ChapterModal
        open={chapterModalOpen}
        initial={editingChapter}
        onClose={() => setChapterModalOpen(false)}
        onSubmit={async (title) => {
          if (editingChapter) {
            await updateChapter(editingChapter.id, { title });
          } else if (chapterParentSubjectId) {
            const created = await createChapter({
              subjectId: chapterParentSubjectId,
              title,
            });
            setSelectedSubjectId(chapterParentSubjectId);
            setSelectedChapterId(created.id);
          }
        }}
      />

      <ConfirmSoftDeleteModal
        open={deleteDialog !== null}
        title={deleteDialog?.title ?? ""}
        message={deleteDialog?.message ?? ""}
        onClose={() => setDeleteDialog(null)}
        onConfirm={async () => {
          if (deleteDialog) await deleteDialog.onConfirm();
        }}
      />

      <CommandPaletteModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectResult={handleSelectSearchResult}
      />

      <ReLoginModal
        open={reLoginOpen}
        defaultEmail={userEmail}
        onClose={() => setReLoginOpen(false)}
        onSuccess={async () => {
          await triggerSync();
        }}
      />

      <UpdateBannerModal
        open={Boolean(availableUpdate && !updateDismissed)}
        update={availableUpdate}
        onDismiss={() => setUpdateDismissed(true)}
        onDownload={() => {
          if (availableUpdate) {
            void openApkDownload(availableUpdate.downloadUrl);
          }
        }}
      />

      <OrigamiCelebration />
      <OrigamiFxOverlay />
      <LowPolyShatterOverlay />
    </div>
  );
}
