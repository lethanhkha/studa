import type { Semester } from "@studa/shared";
import { Archive, ArchiveRestore, Plus, Star } from "lucide-react";

export interface SemesterPickerProps {
  semesters: Semester[];
  selectedId: string | null;
  showArchived: boolean;
  onSelect: (id: string) => void;
  onToggleShowArchived: () => void;
  onCreate: () => void;
  onToggleArchive: (semester: Semester) => void;
  onSetCurrent: (semester: Semester) => void;
}

export function SemesterPicker({
  semesters,
  selectedId,
  showArchived,
  onSelect,
  onToggleShowArchived,
  onCreate,
  onToggleArchive,
  onSetCurrent,
}: SemesterPickerProps) {
  const current = semesters.find((s) => s.id === selectedId) ?? null;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <select
          aria-label="Chọn học kỳ"
          value={selectedId ?? ""}
          onChange={(e) => onSelect(e.target.value)}
          className="h-9 flex-1 min-w-0 px-2.5 rounded-[8px] text-[13px] font-medium outline-none cursor-pointer"
          style={{
            backgroundColor: "var(--glass-control-bg)",
            border: "1px solid var(--glass-border-subtle)",
            color: "var(--text-primary)",
          }}
        >
          {semesters.length === 0 ? (
            <option
              value=""
              style={{ backgroundColor: "var(--bg-surface)", color: "var(--text-primary)" }}
            >
              Chưa có học kỳ
            </option>
          ) : null}
          {semesters.map((s) => (
            <option
              key={s.id}
              value={s.id}
              style={{ backgroundColor: "var(--bg-surface)", color: "var(--text-primary)" }}
            >
              {s.isCurrent ? "⭐ " : ""}
              {s.name}
              {s.isArchived ? " (Lưu trữ)" : ""}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={onCreate}
          className="w-9 h-9 shrink-0 rounded-[8px] flex items-center justify-center cursor-pointer"
          style={{
            backgroundColor: "var(--glass-control-bg)",
            border: "1px solid var(--glass-border-subtle)",
            color: "var(--text-primary)",
          }}
          title="Thêm học kỳ mới"
          aria-label="Thêm học kỳ mới"
        >
          <Plus className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>

      {current ? (
        <div className="flex items-center justify-between gap-1.5 px-0.5 pt-0.5">
          {current.isCurrent ? (
            <span
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[8px] text-[11px] font-semibold"
              style={{
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent-primary)",
                border: "1px solid var(--accent-primary)",
              }}
            >
              <Star className="w-3 h-3 fill-current" strokeWidth={1.9} />
              Học kỳ hiện tại
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onSetCurrent(current)}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[8px] text-[11px] font-semibold cursor-pointer transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: "var(--coral-soft)",
                color: "var(--coral-punch)",
                border: "1px solid var(--coral-punch)",
              }}
              title="Đặt học kỳ này làm học kỳ hiện tại"
            >
              <Star className="w-3 h-3" strokeWidth={2} />
              Đặt làm kỳ hiện tại
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleArchive(current)}
            className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
            style={{ color: "var(--text-muted)" }}
            title={current.isArchived ? "Bỏ lưu trữ học kỳ" : "Lưu trữ học kỳ này"}
          >
            {current.isArchived ? (
              <>
                <ArchiveRestore className="w-3 h-3" strokeWidth={1.5} />
                Mở lại
              </>
            ) : (
              <>
                <Archive className="w-3 h-3" strokeWidth={1.5} />
                Lưu trữ
              </>
            )}
          </button>
        </div>
      ) : null}

      <div className="flex items-center justify-between px-0.5">
        <button
          type="button"
          onClick={onToggleShowArchived}
          className="text-[11px] font-medium cursor-pointer"
          style={{ color: "var(--text-muted)" }}
        >
          {showArchived ? "Ẩn học kỳ lưu trữ" : "Hiện học kỳ lưu trữ"}
        </button>
      </div>
    </div>
  );
}
