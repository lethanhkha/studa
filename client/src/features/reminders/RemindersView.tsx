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
import { ReminderFormModal } from "./ReminderFormModal";
import { ReminderRow } from "./ReminderRow";
import { useRemindersList } from "./useReminders";

export interface RemindersViewProps {
  onOpenNote?: (noteId: string) => void;
}

const BUCKET_META: Array<{ key: ReminderBucketKey; label: string; isDanger?: boolean }> = [
  { key: "overdue", label: "Quá hạn", isDanger: true },
  { key: "today", label: "Hôm nay" },
  { key: "upcoming", label: "Sắp tới" },
  { key: "completed", label: "Đã xong" },
];

export function RemindersView({ onOpenNote }: RemindersViewProps) {
  const reminders = useRemindersList();
  const subjects =
    useLiveQuery(() => studaDb.subjects.filter((s) => !s.deletedAt).sortBy("name"), []) ?? [];

  const [subjectFilter, setSubjectFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);

  const filtered = useMemo(() => {
    const list = reminders ?? [];
    if (!subjectFilter) return list;
    return list.filter((item) => item.subjectId === subjectFilter);
  }, [reminders, subjectFilter]);

  const buckets = useMemo(() => groupRemindersByBucket(filtered), [filtered]);

  return (
    <div className="w-full max-w-[780px] mx-auto p-4 md:p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
            Deadline &amp; Ôn tập
          </h1>
          <p className="text-[13px]" style={{ color: "var(--text-muted)" }}>
            Theo dõi hạn nộp bài tập và lịch ôn thi gắn trực tiếp với từng môn học.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={subjectFilter}
            onChange={(event) => setSubjectFilter(event.target.value)}
            className="h-9 px-2.5 rounded-[6px] text-[13px] outline-none cursor-pointer"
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
            <Plus className="w-4 h-4" strokeWidth={1.5} />
            Tạo nhắc nhở
          </Button>
        </div>
      </div>

      {subjects.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Chưa có môn học nào"
          description="Hãy tạo ít nhất một môn học trước khi thêm deadline hoặc lịch ôn tập."
        />
      ) : filtered.length === 0 ? (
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
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              Tạo nhắc nhở đầu tiên
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-5">
          {BUCKET_META.map(({ key, label, isDanger }) => {
            const items = buckets[key];
            if (items.length === 0) return null;
            return (
              <section key={key} className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <h2
                    className="text-[12px] font-semibold uppercase tracking-wider"
                    style={{ color: isDanger ? "var(--status-danger)" : "var(--text-muted)" }}
                  >
                    {label}
                  </h2>
                  <span
                    className="text-[11px] font-mono-num px-1.5 py-0.5 rounded-full"
                    style={{
                      backgroundColor: "var(--bg-elevated)",
                      color: isDanger ? "var(--status-danger)" : "var(--text-muted)",
                    }}
                  >
                    {items.length}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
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
    </div>
  );
}
