import { useEffect } from "react";
import type { SearchResultItem } from "../../lib/search/vietnamese-search";
import { SearchPanelContent } from "./SearchPanelContent";

export interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onSelectResult: (item: SearchResultItem) => void;
}

export function CommandPaletteModal({
  open,
  onClose,
  onSelectResult,
}: CommandPaletteModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4"
      style={{ backgroundColor: "rgba(15, 17, 21, 0.4)" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm nhanh ghi chú"
    >
      <div
        className="w-full max-w-2xl h-[70vh] max-h-[540px] rounded-[12px] p-4 flex flex-col"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          boxShadow: "var(--shadow-popover)",
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <SearchPanelContent
          autoFocus
          onSelectResult={(item) => {
            onSelectResult(item);
            onClose();
          }}
        />
      </div>
    </div>
  );
}
