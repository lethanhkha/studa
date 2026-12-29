import type { SearchResultItem } from "../../lib/search/vietnamese-search";
import { SearchPanelContent } from "./SearchPanelContent";

export interface SearchTabViewProps {
  onSelectResult: (item: SearchResultItem) => void;
}

export function SearchTabView({ onSelectResult }: SearchTabViewProps) {
  return (
    <div className="flex flex-col h-full min-h-0">
      <h2
        className="text-[16px] font-semibold mb-3 shrink-0"
        style={{ color: "var(--text-primary)" }}
      >
        Tìm kiếm ghi chú
      </h2>
      <div className="flex-1 min-h-0">
        <SearchPanelContent autoFocus={false} onSelectResult={onSelectResult} />
      </div>
    </div>
  );
}
