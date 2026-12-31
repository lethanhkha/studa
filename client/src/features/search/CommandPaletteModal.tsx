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
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 backdrop-blur-md motion-modal-backdrop"
      style={{ backgroundColor: "rgba(6, 10, 24, 0.64)" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm nhanh ghi chú"
    >
      <div
        className="w-full max-w-2xl h-[70vh] max-h-[540px] rounded-[16px] p-4 flex flex-col glass-popover motion-modal-dialog"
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
