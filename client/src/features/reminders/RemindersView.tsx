import type { Reminder } from "@studa/shared";
import { useLiveQuery } from "dexie-react-hooks";
import { CalendarClock, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { studaDb } from "../../lib/db/studa-db";
import {
  createReminder,
  groupRemindersByBucket,
  softDeleteReminder,
  toggleReminderCompleted,
  updateReminder,
  type ReminderBucketKey,
} from "../../lib/repositories/reminder-repo";
import { OrigamiPlaneCompanion } from "../skyward/OrigamiPlaneCompanion";
import { SkywardPageShell } from "../skyward/SkywardPageShell";
import { ReminderFormModal } from "./ReminderFormModal";
import { ReminderRow } from "./ReminderRow";
import { useRemindersList } from "./useReminders";

export interface RemindersViewProps {
  theme?: "light" | "dark";
  focusMode?: boolean;
  onOpenNote?: (noteId: string) => void;
}

const BUCKET_META: Array<{
  key: ReminderBucketKey;
  label: string;
  accent: string;
  isDanger?: boolean;
}> = [
  { key: "overdue", label: "Quá hạn", accent: "var(--status-danger)", isDanger: true },
  { key: "today", label: "Hôm nay", accent: "var(--accent-primary)" },
  { key: "upcoming", label: "Sắp tới", accent: "var(--status-warning)" },
  { key: "completed", label: "Đã xong", accent: "var(--status-success)" },
];

export function RemindersView({
  theme = "light",
  focusMode = false,
  onOpenNote,
}: RemindersViewProps) {
  const reminders = useRemindersList();
  const subjects =
    useLiveQuery(() => studaDb.subjects.filter((s) => !s.deletedAt).sortBy("name"), []) ?? [];

  const [subjectFilter, setSubjectFilter] = useState("");
  const [bucketFilter, setBucketFilter] = useState<ReminderBucketKey | "all">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);

  const surfaceBg = "var(--glass-panel-bg)";

  const filtered = useMemo(() => {
    const list = reminders ?? [];
    if (!subjectFilter) return list;
    return list.filter((item) => item.subjectId === subjectFilter);
  }, [reminders, subjectFilter]);

  const buckets = useMemo(() => groupRemindersByBucket(filtered), [filtered]);
  const visibleBuckets =
    bucketFilter === "all"
      ? BUCKET_META
      : BUCKET_META.filter((meta) => meta.key === bucketFilter);

  return (
    <SkywardPageShell theme={theme} focusMode={focusMode} maxWidthClass="max-w-[920px]">
      {/* Hero header */}
      <section
        className="relative rounded-[16px] p-5 md:p-6 flex flex-wrap items-center justify-between gap-4 overflow-hidden"
        style={{
          background: surfaceBg,
          backdropFilter: "var(--glass-filter)",
          WebkitBackdropFilter: "var(--glass-filter)",
          border: "1px solid var(--glass-border)",
          boxShadow: "var(--shadow-popover)",
        }}
      >
        <OrigamiPlaneCompanion
          size={26}
          accent="gold"
          className="absolute top-3 right-4 hidden sm:inline-flex"
        />

        <div>
          <h1
            className="text-[22px] font-bold tracking-[-0.02em] flex items-center gap-2"
            style={{ color: "var(--text-primary)" }}
          >
            <CalendarClock
              className="w-5 h-5"
              style={{ color: "var(--coral-punch)" }}
              strokeWidth={1.75}
            />
            Deadline &amp; Ôn tập
          </h1>
          <p className="text-[13px] mt-1" style={{ color: "var(--text-secondary)" }}>
            Theo dõi hạn nộp bài tập và lịch ôn thi gắn trực tiếp với từng môn học.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 pr-6">
          <select
            value={subjectFilter}
            onChange={(event) => setSubjectFilter(event.target.value)}
            className="h-9 px-3 rounded-[10px] text-[13px] outline-none cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-secondary)",
              border: "1px solid var(--border-subtle)",
            }}
            aria-label="Lọc theo môn học"
          >
            <option value="">Tất cả môn</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>

          <Button
            variant="primary"
            disabled={subjects.length === 0}
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            Tạo nhắc nhở
          </Button>
        </div>
      </section>

      {/* 4 Status Filter Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {BUCKET_META.map(({ key, label, accent }) => {
          const active = bucketFilter === key;
          const count = buckets[key].length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setBucketFilter((prev) => (prev === key ? "all" : key))}
              className="rounded-[12px] p-3.5 text-left flex flex-col gap-1 cursor-pointer transition-all"
              style={{
                background: active ? "var(--glass-card-active-bg)" : surfaceBg,
                backdropFilter: "var(--glass-filter)",
                WebkitBackdropFilter: "var(--glass-filter)",
                border: `1.5px solid ${active ? accent : "var(--glass-border)"}`,
                boxShadow: "var(--glass-shadow)",
              }}
            >
              <span className="text-[12px] font-semibold" style={{ color: accent }}>
                {label}
              </span>
              <span
                className="text-[24px] font-bold font-mono-num leading-none"
                style={{ color: "var(--text-primary)" }}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {subjects.length === 0 ? (
        <div
          className="rounded-[14px] p-6"
          style={{
            backgroundColor: surfaceBg,
            border: "1px solid var(--border-subtle)",
          }}
        >
          <EmptyState
            icon={CalendarClock}
            title="Chưa có môn học nào"
            description="Hãy tạo ít nhất một môn học trước khi thêm deadline hoặc lịch ôn tập."
          />
        </div>
      ) : filtered.length === 0 ? (
        <div
          className="rounded-[14px] p-6"
          style={{
            backgroundColor: surfaceBg,
            border: "1px solid var(--border-subtle)",
          }}
        >
          <EmptyState
            icon={CalendarClock}
            title="Chưa có lịch nhắc nào"
            description="Bấm “Tạo nhắc nhở” để đặt hạn nộp bài hoặc lịch ôn tập cho môn học."
            action={
              <Button
                variant="primary"
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="w-4 h-4" strokeWidth={1.75} />
                Tạo nhắc nhở đầu tiên
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-5 pb-4">
          {visibleBuckets.map(({ key, label, accent, isDanger }) => {
            const items = buckets[key];
            if (items.length === 0 && bucketFilter === "all") return null;
            return (
              <section key={key} className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <h2
                    className="text-[12px] font-semibold uppercase tracking-wider"
                    style={{ color: isDanger ? "var(--status-danger)" : accent }}
                  >
                    {label}
                  </h2>
                  <span
                    className="text-[11px] font-mono-num px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: surfaceBg,
                      color: accent,
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {items.length}
                  </span>
                </div>

                {items.length === 0 ? (
                  <p className="text-[13px] py-2" style={{ color: "var(--text-muted)" }}>
                    Không có mục nào trong nhóm này.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {items.map((item) => (
                      <ReminderRow
                        key={item.id}
                        reminder={item}
                        isOverdue={key === "overdue"}
                        onToggle={(id) => {
                          void toggleReminderCompleted(id);
                        }}
                        onEdit={(target) => {
                          setEditing(target);
                          setModalOpen(true);
                        }}
                        onDelete={(id) => {
                          void softDeleteReminder(id);
                        }}
                        onOpenNote={onOpenNote}
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <ReminderFormModal
        open={modalOpen}
        initial={editing}
        onClose={() => setModalOpen(false)}
        onSubmit={async (values) => {
          if (editing) {
            await updateReminder(editing.id, values);
          } else {
            await createReminder(values);
          }
        }}
      />
    </SkywardPageShell>
  );
}
