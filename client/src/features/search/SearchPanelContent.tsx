import { SUBJECT_COLORS } from "@studa/shared";
import { useLiveQuery } from "dexie-react-hooks";
import { FileText, Image, Pin, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EmptyState } from "../../components/ui/EmptyState";
import { studaDb } from "../../lib/db/studa-db";
import {
  highlightMatches,
  searchNotesOffline,
  type SearchFilters,
  type SearchResultItem,
} from "../../lib/search/vietnamese-search";

export interface SearchPanelContentProps {
  autoFocus?: boolean;
  onSelectResult: (item: SearchResultItem) => void;
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const segments = highlightMatches(text, query);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.matched ? (
          <mark
            key={`${idx}-${seg.text}`}
            className="rounded-[2px] px-0.5"
            style={{
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent-primary)",
            }}
          >
            {seg.text}
          </mark>
        ) : (
          <span key={`${idx}-${seg.text}`}>{seg.text}</span>
        ),
      )}
    </>
  );
}

export function SearchPanelContent({
  autoFocus = true,
  onSelectResult,
}: SearchPanelContentProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<SearchFilters>({
    pinnedOnly: false,
    hasPdf: false,
    hasImage: false,
    subjectId: null,
  });
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const subjects =
    useLiveQuery(
      () => studaDb.subjects.filter((s) => !s.deletedAt).sortBy("name"),
      [],
    ) ?? [];

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus]);

  useEffect(() => {
    let cancelled = false;
    void searchNotesOffline(query, filters).then((items) => {
      if (cancelled) return;
      setResults(items);
      setActiveIndex(0);
    });
    return () => {
      cancelled = true;
    };
  }, [query, filters]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (results.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      const selected = results[activeIndex];
      if (selected) {
        event.preventDefault();
        onSelectResult(selected);
      }
    }
  }

  return (
    <div className="flex flex-col h-full min-h-0 gap-3">
      {/* Search input */}
      <div
        className="flex items-center gap-2 h-10 px-3 rounded-[6px] shrink-0"
        style={{
          backgroundColor: "var(--bg-elevated)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        <Search className="w-4 h-4 shrink-0" style={{ color: "var(--text-muted)" }} strokeWidth={1.5} />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Tìm ghi chú, công thức, code, tag (có/không dấu)..."
          className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[13px]"
          style={{ color: "var(--text-primary)" }}
          aria-label="Từ khóa tìm kiếm"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="p-1 rounded-[4px] cursor-pointer"
            style={{ color: "var(--text-muted)" }}
            aria-label="Xóa từ khóa"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        ) : null}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        {(
          [
            { key: "pinnedOnly", label: "Đã ghim" },
            { key: "hasPdf", label: "Có PDF" },
            { key: "hasImage", label: "Có ảnh" },
          ] as const
        ).map(({ key, label }) => {
          const active = Boolean(filters[key]);
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilters((prev) => ({ ...prev, [key]: !prev[key] }))}
              className="h-7 px-2.5 rounded-full text-[12px] font-medium cursor-pointer"
              style={{
                backgroundColor: active ? "var(--accent-soft)" : "var(--bg-elevated)",
                color: active ? "var(--accent-primary)" : "var(--text-secondary)",
                border: `1px solid ${active ? "var(--accent-primary)" : "var(--border-subtle)"}`,
              }}
            >
              {label}
            </button>
          );
        })}

        <select
          value={filters.subjectId ?? ""}
          onChange={(event) =>
            setFilters((prev) => ({
              ...prev,
              subjectId: event.target.value || null,
            }))
          }
          className="h-7 px-2 rounded-[6px] text-[12px] outline-none cursor-pointer ml-auto"
          style={{
            backgroundColor: "var(--bg-surface)",
            color: "var(--text-secondary)",
            border: "1px solid var(--border-subtle)",
          }}
          aria-label="Lọc theo môn học"
        >
          <option value="">Tất cả môn học</option>
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name}
            </option>
          ))}
        </select>
      </div>

      {/* Results list */}
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1.5">
        {results.length === 0 ? (
          <EmptyState
            icon={Search}
            title="Không tìm thấy ghi chú phù hợp"
            description="Thử nhập từ khóa không dấu ngắn hơn hoặc bỏ bớt bộ lọc đang chọn."
          />
        ) : (
          results.map((item, idx) => {
            const isActive = idx === activeIndex;
            const dotColor = SUBJECT_COLORS[item.subjectColor] ?? SUBJECT_COLORS.cobalt;
            return (
              <button
                key={item.noteId}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => onSelectResult(item)}
                className="w-full text-left p-2.5 rounded-[8px] flex flex-col gap-1 cursor-pointer"
                style={{
                  backgroundColor: isActive ? "var(--accent-soft)" : "var(--bg-surface)",
                  border: `1px solid ${isActive ? "var(--accent-primary)" : "var(--border-subtle)"}`,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span
                      className="text-[11px] font-medium truncate"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {item.subjectName}
                    </span>
                    {item.semesterIsArchived ? (
                      <span
                        className="text-[10px] px-1.5 py-0.5 rounded-[4px]"
                        style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-muted)" }}
                      >
                        Đã lưu trữ
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0" style={{ color: "var(--text-muted)" }}>
                    {item.isPinned ? <Pin className="w-3 h-3" strokeWidth={1.5} /> : null}
                    {item.hasImage ? <Image className="w-3 h-3" strokeWidth={1.5} /> : null}
                    {item.hasPdf ? <FileText className="w-3 h-3" strokeWidth={1.5} /> : null}
                  </div>
                </div>

                <div
                  className="text-[13px] font-semibold truncate"
                  style={{ color: "var(--text-primary)" }}
                >
                  <HighlightedText text={item.title} query={query} />
                </div>

                {item.snippet ? (
                  <p
                    className="text-[12px] line-clamp-2 leading-[1.45]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <HighlightedText text={item.snippet} query={query} />
                  </p>
                ) : null}

                {item.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[11px] px-1.5 py-0.5 rounded-[4px]"
                        style={{
                          backgroundColor: "var(--bg-elevated)",
                          color: "var(--text-muted)",
                        }}
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                ) : null}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
