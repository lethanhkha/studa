import type { Semester } from "@studa/shared";
import { Archive, ArchiveRestore, Plus } from "lucide-react";

export interface SemesterPickerProps {
  semesters: Semester[];
  selectedId: string | null;
  showArchived: boolean;
  onSelect: (id: string) => void;
  onToggleShowArchived: () => void;
  onCreate: () => void;
  onToggleArchive: (semester: Semester) => void;
}

export function SemesterPicker({
  semesters,
  selectedId,
  showArchived,
  onSelect,
  onToggleShowArchived,
  onCreate,
  onToggleArchive,
}: SemesterPickerProps) {
  const current = semesters.find((s) => s.id === selectedId) ?? null;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <select
          aria-label="Chọn học kỳ"
          value={selectedId ?? ""}
          onChange={(e) => onSelect(e.target.value)}
          className="h-9 flex-1 min-w-0 px-2.5 rounded-[6px] text-[13px] font-medium outline-none cursor-pointer"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        >
          {semesters.length === 0 ? (
            <option value="">Chưa có học kỳ</option>
          ) : null}
          {semesters.map((s) => (
            <option key={s.id} value={s.id}>
              {s.isCurrent ? "⭐ " : ""}
              {s.name}
              {s.isArchived ? " (Lưu trữ)" : ""}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={onCreate}
          className="w-9 h-9 shrink-0 rounded-[6px] flex items-center justify-center cursor-pointer"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            color: "var(--text-secondary)",
          }}
          title="Thêm học kỳ mới"
          aria-label="Thêm học kỳ mới"
        >
          <Plus className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>

      <div className="flex items-center justify-between px-0.5">
        <button
          type="button"
          onClick={onToggleShowArchived}
          className="text-[11px] font-medium cursor-pointer"
          style={{ color: "var(--text-muted)" }}
        >
          {showArchived ? "Ẩn học kỳ lưu trữ" : "Hiện học kỳ lưu trữ"}
        </button>
        {current ? (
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
        ) : null}
      </div>
    </div>
  );
}
