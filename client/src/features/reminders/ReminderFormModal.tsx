import type {
  CreateReminderInput,
  Reminder,
  ReminderKind,
  ReminderPriority,
} from "@studa/shared";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { Button } from "../../components/ui/Button";
import { GlassSelect } from "../../components/ui/GlassSelect";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { studaDb } from "../../lib/db/studa-db";

export interface ReminderFormModalProps {
  open: boolean;
  initial: Reminder | null;
  onClose: () => void;
  onSubmit: (values: CreateReminderInput) => Promise<void>;
}

function toDatetimeLocalValue(iso: string | undefined): string {
  const date = iso ? new Date(iso) : new Date(Date.now() + 2 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function ReminderFormModal({
  open,
  initial,
  onClose,
  onSubmit,
}: ReminderFormModalProps) {
  const subjectRows = useLiveQuery(
    () => studaDb.subjects.filter((s) => !s.deletedAt).sortBy("name"),
    [],
  );
  const subjects = useMemo(() => subjectRows ?? [], [subjectRows]);

  const [subjectId, setSubjectId] = useState("");
  const [noteId, setNoteId] = useState("");
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<ReminderKind>("deadline");
  const [priority, setPriority] = useState<ReminderPriority>("medium");
  const [dueAtLocal, setDueAtLocal] = useState(() => toDatetimeLocalValue(undefined));
  const [notifyBeforeMinutes, setNotifyBeforeMinutes] = useState(60);
  const [submitting, setSubmitting] = useState(false);

  const notesForSubject =
    useLiveQuery(async () => {
      if (!subjectId) return [];
      return studaDb.notes
        .where("subjectId")
        .equals(subjectId)
        .filter((n) => !n.deletedAt)
        .toArray();
    }, [subjectId]) ?? [];

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setSubjectId(initial.subjectId);
      setNoteId(initial.noteId ?? "");
      setTitle(initial.title);
      setKind(initial.kind);
      setPriority(initial.priority);
      setDueAtLocal(toDatetimeLocalValue(initial.dueAt));
      setNotifyBeforeMinutes(initial.notifyBeforeMinutes);
    } else {
      setSubjectId((prev) => prev || subjects[0]?.id || "");
      setNoteId("");
      setTitle("");
      setKind("deadline");
      setPriority("medium");
      setDueAtLocal(toDatetimeLocalValue(undefined));
      setNotifyBeforeMinutes(60);
    }
  }, [open, initial, subjects]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!subjectId || !title.trim() || !dueAtLocal) return;
    setSubmitting(true);
    try {
      await onSubmit({
        subjectId,
        noteId: noteId || null,
        title: title.trim(),
        kind,
        priority,
        dueAt: new Date(dueAtLocal).toISOString(),
        notifyBeforeMinutes,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title={initial ? "Chỉnh sửa lịch nhắc" : "Tạo deadline / lịch ôn tập"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-[13px]">
          <span style={{ color: "var(--text-secondary)" }}>Tiêu đề</span>
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="VD: Nộp bài tập lớn Giải tích"
            required
          />
        </label>

        <div className="flex flex-col gap-1 text-[13px]">
          <span style={{ color: "var(--text-secondary)" }}>Môn học</span>
          <GlassSelect
            ariaLabel="Chọn môn học"
            value={subjectId}
            placeholder="Chọn môn học"
            className="w-full"
            options={subjects.map((subject) => ({
              value: subject.id,
              label: subject.name,
            }))}
            onChange={(val) => {
              setSubjectId(val);
              setNoteId("");
            }}
          />
        </div>

        <div className="flex flex-col gap-1 text-[13px]">
          <span style={{ color: "var(--text-secondary)" }}>Ghi chú ôn tập liên kết (tùy chọn)</span>
          <GlassSelect
            ariaLabel="Chọn ghi chú ôn tập liên kết"
            value={noteId}
            placeholder="Không liên kết"
            className="w-full"
            options={[
              { value: "", label: "Không liên kết" },
              ...notesForSubject.map((note) => ({
                value: note.id,
                label: note.title || "Ghi chú chưa đặt tên",
              })),
            ]}
            onChange={(val) => setNoteId(val)}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1 text-[13px]">
            <span style={{ color: "var(--text-secondary)" }}>Loại</span>
            <GlassSelect
              ariaLabel="Chọn loại nhắc nhở"
              value={kind}
              className="w-full"
              options={[
                { value: "deadline", label: "Deadline" },
                { value: "review", label: "Ôn tập" },
              ]}
              onChange={(val) => setKind(val as ReminderKind)}
            />
          </div>

          <div className="flex flex-col gap-1 text-[13px]">
            <span style={{ color: "var(--text-secondary)" }}>Ưu tiên</span>
            <GlassSelect
              ariaLabel="Chọn mức ưu tiên"
              value={priority}
              className="w-full"
              options={[
                { value: "low", label: "Thấp" },
                { value: "medium", label: "Trung bình" },
                { value: "high", label: "Cao" },
              ]}
              onChange={(val) => setPriority(val as ReminderPriority)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex flex-col gap-1 text-[13px]">
            <span style={{ color: "var(--text-secondary)" }}>Thời hạn</span>
            <input
              type="datetime-local"
              value={dueAtLocal}
              onChange={(event) => setDueAtLocal(event.target.value)}
              required
              className="h-9 px-2.5 rounded-[10px] text-[13px] font-mono-num outline-none"
              style={{
                backgroundColor: "var(--glass-control-bg)",
                color: "var(--text-primary)",
                border: "1px solid var(--glass-border-subtle)",
              }}
            />
          </label>

          <div className="flex flex-col gap-1 text-[13px]">
            <span style={{ color: "var(--text-secondary)" }}>Nhắc trước</span>
            <GlassSelect
              ariaLabel="Chọn thời gian nhắc trước"
              value={String(notifyBeforeMinutes)}
              className="w-full"
              options={[
                { value: "0", label: "Đúng giờ" },
                { value: "15", label: "15 phút" },
                { value: "30", label: "30 phút" },
                { value: "60", label: "1 giờ" },
                { value: "1440", label: "1 ngày" },
              ]}
              onChange={(val) => setNotifyBeforeMinutes(Number(val))}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-2">
          <Button type="button" variant="cancel" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" variant="primary" disabled={submitting || !subjectId || !title.trim()}>
            {initial ? "Lưu thay đổi" : "Tạo nhắc nhở"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
