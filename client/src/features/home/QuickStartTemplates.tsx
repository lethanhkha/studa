import { BookOpen, Code2, GraduationCap, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { PaperTiltCard } from "../skyward/PaperTiltCard";
import {
  applyQuickStartTemplate,
  type QuickStartResult,
  type QuickStartTemplateId,
} from "./quick-start";

export interface QuickStartTemplatesProps {
  onTemplateCreated: (result: QuickStartResult) => void;
  onCreateCustomSemester: () => void;
}

const TEMPLATE_CARDS: Array<{
  id: QuickStartTemplateId;
  title: string;
  description: string;
  accent: string;
  soft: string;
  Icon: typeof BookOpen;
}> = [
  {
    id: "it-semester",
    title: "Học kỳ CNTT (Khuyên dùng)",
    description: "Tạo sẵn HK2 2026-2027 cùng 3 môn CTDL, Cơ sở dữ liệu & Mạng máy tính.",
    accent: "var(--accent-primary)",
    soft: "var(--accent-soft)",
    Icon: Code2,
  },
  {
    id: "self-study",
    title: "Tự học & TOEIC",
    description: "Tạo không gian riêng cho TOEIC Listening & Reading và Dự án cá nhân.",
    accent: "var(--coral-punch)",
    soft: "var(--coral-soft)",
    Icon: GraduationCap,
  },
  {
    id: "basic",
    title: "Sổ tay tối giản",
    description: "Chỉ 1 học kỳ + 1 môn học + 1 ghi chú mở đầu để bạn tự sắp xếp.",
    accent: "var(--status-success)",
    soft: "var(--bg-elevated)",
    Icon: BookOpen,
  },
];

export function QuickStartTemplates({
  onTemplateCreated,
  onCreateCustomSemester,
}: QuickStartTemplatesProps) {
  const [busyId, setBusyId] = useState<QuickStartTemplateId | null>(null);

  async function handlePick(id: QuickStartTemplateId) {
    if (busyId) return;
    setBusyId(id);
    try {
      const result = await applyQuickStartTemplate(id);
      onTemplateCreated(result);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-bold" style={{ color: "var(--text-primary)" }}>
            Bắt đầu nhanh trong 1 chạm
          </h2>
          <p className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
            Chọn một mẫu để dựng ngay bàn học có sẵn môn học &amp; ghi chú chào mừng.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={onCreateCustomSemester}>
          <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
          Tự tạo học kỳ
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {TEMPLATE_CARDS.map(({ id, title, description, accent, soft, Icon }) => {
          const isBusy = busyId === id;
          return (
            <PaperTiltCard key={id} maxTilt={4}>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void handlePick(id)}
                className="w-full h-full text-left p-4 rounded-[14px] flex flex-col gap-2.5 cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                  boxShadow: "var(--shadow-card)",
                }}
              >
                <div
                  className="w-9 h-9 rounded-[10px] flex items-center justify-center"
                  style={{ backgroundColor: soft, color: accent }}
                >
                  <Icon className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <div className="text-[14px] font-bold" style={{ color: "var(--text-primary)" }}>
                  {isBusy ? "Đang khởi tạo..." : title}
                </div>
                <p className="text-[12px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {description}
                </p>
              </button>
            </PaperTiltCard>
          );
        })}
      </div>
    </div>
  );
}
