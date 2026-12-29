import type {
  CreateReminderInput,
  Reminder,
  ReminderKind,
  ReminderPriority,
} from "@studa/shared";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { Button } from "../../components/ui/Button";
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

        <label className="flex flex-col gap-1 text-[13px]">
          <span style={{ color: "var(--text-secondary)" }}>Môn học</span>
          <select
            value={subjectId}
            onChange={(event) => {
              setSubjectId(event.target.value);
              setNoteId("");
            }}
            required
            className="h-9 px-3 rounded-[6px] text-[13px] outline-none"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-primary)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <option value="">Chọn môn học</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[13px]">
          <span style={{ color: "var(--text-secondary)" }}>Ghi chú ôn tập liên kết (tùy chọn)</span>
          <select
            value={noteId}
            onChange={(event) => setNoteId(event.target.value)}
            className="h-9 px-3 rounded-[6px] text-[13px] outline-none"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-primary)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <option value="">Không liên kết</option>
            {notesForSubject.map((note) => (
              <option key={note.id} value={note.id}>
                {note.title || "Ghi chú chưa đặt tên"}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex flex-col gap-1 text-[13px]">
            <span style={{ color: "var(--text-secondary)" }}>Loại</span>
            <select
              value={kind}
              onChange={(event) => setKind(event.target.value as ReminderKind)}
              className="h-9 px-3 rounded-[6px] text-[13px] outline-none"
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-primary)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <option value="deadline">Deadline</option>
              <option value="review">Ôn tập</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-[13px]">
            <span style={{ color: "var(--text-secondary)" }}>Ưu tiên</span>
            <select
              value={priority}
              onChange={(event) => setPriority(event.target.value as ReminderPriority)}
              className="h-9 px-3 rounded-[6px] text-[13px] outline-none"
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-primary)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <option value="low">Thấp</option>
              <option value="medium">Trung bình</option>
              <option value="high">Cao</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex flex-col gap-1 text-[13px]">
            <span style={{ color: "var(--text-secondary)" }}>Thời hạn</span>
            <input
              type="datetime-local"
              value={dueAtLocal}
              onChange={(event) => setDueAtLocal(event.target.value)}
              required
              className="h-9 px-2.5 rounded-[6px] text-[13px] font-mono-num outline-none"
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-primary)",
                border: "1px solid var(--border-subtle)",
              }}
            />
          </label>

          <label className="flex flex-col gap-1 text-[13px]">
            <span style={{ color: "var(--text-secondary)" }}>Nhắc trước</span>
            <select
              value={notifyBeforeMinutes}
              onChange={(event) => setNotifyBeforeMinutes(Number(event.target.value))}
              className="h-9 px-3 rounded-[6px] text-[13px] outline-none"
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-primary)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <option value={0}>Đúng giờ</option>
              <option value={15}>15 phút</option>
              <option value={30}>30 phút</option>
              <option value={60}>1 giờ</option>
              <option value={1440}>1 ngày</option>
            </select>
          </label>
        </div>

        <div className="flex justify-end gap-2 mt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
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
