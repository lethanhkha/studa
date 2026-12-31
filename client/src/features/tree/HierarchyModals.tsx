import {
  SUBJECT_COLORS,
  SUBJECT_COLOR_KEYS,
  type Chapter,
  type Semester,
  type Subject,
  type SubjectColorToken,
} from "@studa/shared";
import { type FormEvent, useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";

export function SemesterModal({
  open,
  initial,
  defaultName,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial?: Semester | null;
  defaultName?: string;
  onClose: () => void;
  onSubmit: (values: {
    name: string;
    startDate: string | null;
    endDate: string | null;
    isCurrent: boolean;
  }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isCurrent, setIsCurrent] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? defaultName ?? "");
    setStartDate(initial?.startDate ?? "");
    setEndDate(initial?.endDate ?? "");
    setIsCurrent(initial?.isCurrent ?? (defaultName ? false : true));
  }, [open, initial, defaultName]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        startDate: startDate || null,
        endDate: endDate || null,
        isCurrent,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title={initial ? "Sửa học kỳ" : "Học kỳ mới"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <Input
          id="semester-name"
          label="Tên học kỳ"
          placeholder="Ví dụ: HK1 2026-2027"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            id="semester-start"
            type="date"
            label="Ngày bắt đầu"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            id="semester-end"
            type="date"
            label="Ngày kết thúc"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-[13px] cursor-pointer">
          <input
            type="checkbox"
            checked={isCurrent}
            onChange={(e) => setIsCurrent(e.target.checked)}
          />
          <span>Đặt làm học kỳ hiện tại</span>
        </label>
        <div className="flex justify-end gap-2 mt-2">
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Đang lưu..." : "Lưu"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function SubjectModal({
  open,
  initial,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial?: Subject | null;
  onClose: () => void;
  onSubmit: (values: {
    name: string;
    code: string;
    colorToken: SubjectColorToken;
  }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [colorToken, setColorToken] = useState<SubjectColorToken>("cobalt");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? "");
    setCode(initial?.code ?? "");
    setColorToken((initial?.colorToken as SubjectColorToken | undefined) ?? "cobalt");
  }, [open, initial]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSubmit({ name: name.trim(), code: code.trim(), colorToken });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title={initial ? "Sửa môn học" : "Thêm môn học"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <Input
          id="subject-name"
          label="Tên môn học"
          placeholder="Ví dụ: Cấu trúc dữ liệu & Giải thuật"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          id="subject-code"
          label="Mã viết tắt (tùy chọn)"
          placeholder="Ví dụ: CTDL"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
            Màu nhận diện môn học
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            {SUBJECT_COLOR_KEYS.map((key) => {
              const selected = colorToken === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setColorToken(key)}
                  className="w-7 h-7 rounded-full cursor-pointer transition-transform"
                  style={{
                    backgroundColor: SUBJECT_COLORS[key],
                    outline: selected ? "2px solid var(--text-primary)" : "none",
                    outlineOffset: "2px",
                  }}
                  aria-label={`Chọn màu ${key}`}
                />
              );
            })}
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-2">
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Đang lưu..." : "Lưu"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function ChapterModal({
  open,
  initial,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial?: Chapter | null;
  onClose: () => void;
  onSubmit: (title: string) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title ?? "");
  }, [open, initial]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSubmit(title.trim());
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={initial ? "Sửa chương / buổi học" : "Thêm chương / buổi học"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <Input
          id="chapter-title"
          label="Tên chương hoặc buổi học"
          placeholder="Ví dụ: Chương 2: Cây nhị phân"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="flex justify-end gap-2 mt-2">
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Đang lưu..." : "Lưu"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function ConfirmSoftDeleteModal({
  open,
  title,
  message,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);

  async function handleConfirm() {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="text-[13px] leading-relaxed mb-4" style={{ color: "var(--text-secondary)" }}>
        {message}
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Hủy
        </Button>
        <Button variant="danger" disabled={busy} onClick={handleConfirm}>
          {busy ? "Đang chuyển..." : "Chuyển vào Thùng rác"}
        </Button>
      </div>
    </Modal>
  );
}
