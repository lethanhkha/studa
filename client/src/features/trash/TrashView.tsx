import { TRASH_RETENTION_DAYS } from "@studa/shared";
import { RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import {
  purgeAllTrashPermanently,
  purgeEntityPermanently,
  restoreEntity,
  type TrashItem,
} from "../../lib/repositories/hierarchy-repo";
import { triggerFlyRestore } from "../skyward/OrigamiFxOverlay";
import { useLowPolyShatter } from "../skyward/useLowPolyShatter";
import { PaperTiltCard } from "../skyward/PaperTiltCard";
import { SkywardPageShell } from "../skyward/SkywardPageShell";

const ENTITY_LABELS: Record<TrashItem["entity"], string> = {
  semesters: "Học kỳ",
  subjects: "Môn học",
  chapters: "Chương",
  notes: "Ghi chú",
};

export interface TrashViewProps {
  items: TrashItem[] | undefined;
  theme?: "light" | "dark";
  focusMode?: boolean;
}

export function TrashView({
  items,
  theme = "light",
  focusMode = false,
}: TrashViewProps) {
  const surfaceBg = "var(--glass-panel-bg)";
  const [confirmEmptyOpen, setConfirmEmptyOpen] = useState(false);
  const [emptying, setEmptying] = useState(false);
  const { getPhase, getSlotHeight, isReducedCollapse, triggerShatter } =
    useLowPolyShatter();

  return (
    <SkywardPageShell theme={theme} focusMode={focusMode} maxWidthClass="max-w-[880px]">
      <section
        className="rounded-[16px] p-5 md:p-6 flex flex-wrap items-center justify-between gap-3"
        style={{
          background: surfaceBg,
          backdropFilter: "var(--glass-filter)",
          WebkitBackdropFilter: "var(--glass-filter)",
          border: "1px solid var(--glass-border)",
          boxShadow: "var(--shadow-popover)",
        }}
      >
        <div>
          <h1
            className="text-[22px] font-bold tracking-[-0.02em] flex items-center gap-2"
            style={{ color: "var(--text-primary)" }}
          >
            <Trash2
              className="w-5 h-5"
              style={{ color: "var(--status-danger)" }}
              strokeWidth={1.75}
            />
            Thùng rác
          </h1>
          <p className="text-[13px] mt-1" style={{ color: "var(--text-secondary)" }}>
            Các mục đã xóa được giữ an toàn trong {TRASH_RETENTION_DAYS} ngày để bạn khôi phục khi cần.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="px-3 py-1 rounded-full text-[12px] font-mono-num font-semibold"
            style={{
              backgroundColor: "var(--bg-elevated)",
              color: "var(--text-secondary)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            {items ? `${items.length} mục` : "Đang tải..."}
          </span>
          {(items?.length ?? 0) > 0 && (
            <Button size="sm" variant="danger" onClick={() => setConfirmEmptyOpen(true)}>
              Dọn sạch thùng rác
            </Button>
          )}
        </div>
      </section>

      <Modal
        open={confirmEmptyOpen}
        title="Dọn sạch thùng rác?"
        onClose={() => {
          if (!emptying) setConfirmEmptyOpen(false);
        }}
      >
        <p className="text-[13px] mb-4" style={{ color: "var(--text-secondary)" }}>
          Xóa vĩnh viễn toàn bộ {items?.length ?? 0} mục trong Thùng rác? Thao tác này sẽ đồng bộ
          xóa trên mọi thiết bị và không thể hoàn tác.
        </p>
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="secondary"
            disabled={emptying}
            onClick={() => setConfirmEmptyOpen(false)}
          >
            Hủy
          </Button>
          <Button
            variant="danger"
            disabled={emptying}
            onClick={async () => {
              setEmptying(true);
              try {
                await purgeAllTrashPermanently();
                setConfirmEmptyOpen(false);
              } finally {
                setEmptying(false);
              }
            }}
          >
            Xóa tất cả
          </Button>
        </div>
      </Modal>

      {items === undefined ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : items.length === 0 ? (
        <div
          className="rounded-[14px] p-6"
          style={{
            backgroundColor: surfaceBg,
            border: "1px solid var(--border-subtle)",
          }}
        >
          <EmptyState
            icon={Trash2}
            title="Thùng rác đang trống"
            description="Mọi học kỳ, môn học, chương và ghi chú đã xóa mềm sẽ được giữ an toàn tại đây 30 ngày."
          />
        </div>
      ) : (
        <div className="flex flex-col pb-4">
          {items.map((item) => {
            const itemKey = `${item.entity}-${item.id}`;
            const phase = getPhase(itemKey);
            const isBusy = phase !== "idle";
            const isImpacting = phase === "impact" || phase === "cracking";
            const isHidden = phase === "shattered" || phase === "collapsing";
            const isCollapsing = phase === "collapsing";
            const reduced = isReducedCollapse(itemKey);
            const lockedHeight = getSlotHeight(itemKey);

            const pct = Math.min(
              100,
              Math.max(4, Math.round((item.daysRemaining / TRASH_RETENTION_DAYS) * 100)),
            );
            const barColor =
              item.daysRemaining <= 5
                ? "var(--status-danger)"
                : item.daysRemaining <= 14
                  ? "var(--status-warning)"
                  : "var(--status-success)";

            const slotClass = isBusy
              ? reduced
                ? "shatter-slot-reduced overflow-hidden"
                : "shatter-slot overflow-hidden"
              : "";

            return (
              <div
                key={itemKey}
                data-shatter-slot={itemKey}
                className={`${slotClass} ${isCollapsing ? "pb-0" : "pb-3"}`}
                style={
                  isBusy && lockedHeight !== null
                    ? { height: isCollapsing ? 0 : lockedHeight }
                    : undefined
                }
              >
                <PaperTiltCard maxTilt={2.5} disabled={isBusy}>
                  <div
                    className={[
                      "flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 rounded-[12px] glass-card",
                      isImpacting ? "shatter-card-impact" : "",
                      isHidden && !reduced ? "opacity-0 invisible pointer-events-none" : "",
                      isHidden && reduced
                        ? "opacity-0 transition-opacity duration-200 pointer-events-none"
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    style={{
                      boxShadow: "var(--glass-shadow)",
                    }}
                  >
                    <div className="flex-1 min-w-0 flex flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: "var(--accent-soft)",
                            color: "var(--accent-primary)",
                          }}
                        >
                          {ENTITY_LABELS[item.entity]}
                        </span>
                        <span
                          className="text-[14px] font-semibold truncate"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {item.title}
                        </span>
                      </div>

                      <div className="flex flex-col gap-1">
                        <div
                          className="flex items-center justify-between gap-2 text-[11px] font-mono-num"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <span className="truncate">{item.subtitle}</span>
                          <span style={{ color: barColor }}>
                            Còn {item.daysRemaining} / {TRASH_RETENTION_DAYS} ngày
                          </span>
                        </div>
                        <div
                          className="w-full h-1.5 rounded-full overflow-hidden"
                          style={{ backgroundColor: "var(--bg-elevated)" }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: barColor }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={isBusy}
                        onClick={(event) => {
                          const card = event.currentTarget.closest(".glass-card");
                          triggerFlyRestore(
                            card?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect(),
                            item.targetSubjectId,
                          );
                          void restoreEntity(item.entity, item.id);
                        }}
                      >
                        <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} />
                        Khôi phục
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={isBusy}
                        className={isImpacting ? "shatter-btn-flash" : ""}
                        onClick={(event) => {
                          const cardEl = event.currentTarget.closest<HTMLElement>(".glass-card");
                          const slotEl = event.currentTarget.closest<HTMLElement>("[data-shatter-slot]");
                          triggerShatter({
                            id: itemKey,
                            cardEl,
                            slotEl,
                            theme,
                            onComplete: () => {
                              void purgeEntityPermanently(item.entity, item.id);
                            },
                          });
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                        Xóa vĩnh viễn
                      </Button>
                    </div>
                  </div>
                </PaperTiltCard>
              </div>
            );
          })}
        </div>
      )}
    </SkywardPageShell>
  );
}
