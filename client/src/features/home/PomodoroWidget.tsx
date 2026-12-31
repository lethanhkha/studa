import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { triggerOrigamiCelebration } from "../../lib/theme/skyward-helpers";

const FOCUS_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

function formatTimer(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function PomodoroWidget() {
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_SECONDS);
  const [running, setRunning] = useState(false);

  const duration = mode === "focus" ? FOCUS_SECONDS : BREAK_SECONDS;
  const progress = Math.min(1, Math.max(0, 1 - secondsLeft / duration));

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          triggerOrigamiCelebration();
          if (mode === "focus") {
            setMode("break");
            return BREAK_SECONDS;
          }
          setMode("focus");
          return FOCUS_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, mode]);

  function handleSwitchMode(nextMode: "focus" | "break") {
    setRunning(false);
    setMode(nextMode);
    setSecondsLeft(nextMode === "focus" ? FOCUS_SECONDS : BREAK_SECONDS);
  }

  function handleReset() {
    setRunning(false);
    setSecondsLeft(duration);
  }

  return (
    <div
      className="rounded-[14px] p-4 flex flex-col gap-3 min-w-[230px]"
      style={{
        backgroundColor: "var(--glass-control-bg)",
        border: "1px solid var(--glass-border-subtle)",
        boxShadow: "inset 0 1px 0 var(--glass-specular-soft)",
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold"
          style={{ color: mode === "focus" ? "var(--coral-punch)" : "var(--status-success)" }}
        >
          <Timer className="w-3.5 h-3.5" strokeWidth={1.75} />
          {mode === "focus" ? "Tập trung" : "Nghỉ ngắn"}
        </span>
        <div className="flex items-center gap-1 text-[11px]">
          <button
            type="button"
            onClick={() => handleSwitchMode("focus")}
            className="px-2 py-0.5 rounded-full cursor-pointer font-medium"
            style={{
              backgroundColor: mode === "focus" ? "var(--coral-soft)" : "transparent",
              color: mode === "focus" ? "var(--coral-punch)" : "var(--text-muted)",
            }}
          >
            25p
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode("break")}
            className="px-2 py-0.5 rounded-full cursor-pointer font-medium"
            style={{
              backgroundColor: mode === "break" ? "var(--accent-soft)" : "transparent",
              color: mode === "break" ? "var(--accent-primary)" : "var(--text-muted)",
            }}
          >
            5p
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <span
          className="text-[28px] font-bold font-mono-num leading-none tracking-tight"
          style={{ color: "var(--text-primary)" }}
        >
          {formatTimer(secondsLeft)}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRunning((prev) => !prev)}
            className="w-9 h-9 rounded-[10px] flex items-center justify-center cursor-pointer btn-tactile-primary"
            style={{
              backgroundColor: mode === "focus" ? "var(--coral-punch)" : "var(--accent-primary)",
              color: "#FFFFFF",
              boxShadow: "none",
            }}
            aria-label={running ? "Tạm dừng đồng hồ" : "Bắt đầu đồng hồ"}
          >
            {running ? (
              <Pause className="w-4 h-4" strokeWidth={2} />
            ) : (
              <Play className="w-4 h-4 ml-0.5" strokeWidth={2} />
            )}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="w-9 h-9 rounded-[10px] flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: "var(--glass-control-bg)",
              color: "var(--text-secondary)",
              border: "1px solid var(--glass-border-subtle)",
            }}
            aria-label="Đặt lại đồng hồ"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div
        className="w-full h-1.5 rounded-full overflow-hidden"
        style={{ backgroundColor: "var(--glass-control-bg)" }}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${Math.round(progress * 100)}%`,
            backgroundColor: mode === "focus" ? "var(--coral-punch)" : "var(--status-success)",
          }}
        />
      </div>
    </div>
  );
}
