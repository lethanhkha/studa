import { RotateCcw, Trash2 } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import {
  purgeEntityPermanently,
  restoreEntity,
  type TrashItem,
} from "../../lib/repositories/hierarchy-repo";

export function TrashView({ items }: { items: TrashItem[] | undefined }) {
  if (items === undefined) {
    return (
      <div className="w-full max-w-2xl p-6 flex flex-col gap-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl p-6">
      <div className="mb-5">
        <h1
          className="text-[20px] font-bold tracking-tight"
          style={{ color: "var(--text-primary)" }}
        >
          Thùng rác
        </h1>
        <p className="text-[13px] mt-1" style={{ color: "var(--text-secondary)" }}>
          Các mục đã xóa được giữ an toàn trong 30 ngày để bạn khôi phục khi cần.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Trash2}
          title="Thùng rác đang trống"
          description="Các mục đã xóa được giữ an toàn 30 ngày."
        />
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((item) => (
            <div
              key={`${item.entity}-${item.id}`}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-[8px]"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <div className="min-w-0">
                <div
                  className="text-[14px] font-semibold truncate"
                  style={{ color: "var(--text-primary)" }}
                >
                  {item.title}
                </div>
                <div
                  className="text-[12px] font-mono-num mt-0.5"
                  style={{ color: "var(--text-muted)" }}
                >
                  {item.subtitle} • Còn {item.daysRemaining} ngày
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => restoreEntity(item.entity, item.id)}
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Khôi phục
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => purgeEntityPermanently(item.entity, item.id)}
                >
                  Xóa vĩnh viễn
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
