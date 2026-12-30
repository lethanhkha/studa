import { useEffect, useState } from "react";

export interface GreetingMessage {
  greeting: string;
  subline: string;
}

export function getGreetingForKha(now: Date = new Date()): GreetingMessage {
  const hour = now.getHours();
  if (hour >= 5 && hour < 11) {
    return {
      greeting: "Chào buổi sáng, Kha!",
      subline: "Trời nắng đẹp rồi, cùng mở sổ tay và chinh phục bài học hôm nay nhé.",
    };
  }
  if (hour >= 11 && hour < 18) {
    return {
      greeting: "Chào buổi chiều, Kha!",
      subline: "Giữ nhịp tập trung thật tốt — mọi ghi chú của bạn đều đã sẵn sàng offline.",
    };
  }
  if (hour >= 18 && hour < 23) {
    return {
      greeting: "Chúc buổi tối học tập hiệu quả, Kha!",
      subline: "Bật đèn bàn ấm, gom lại kiến thức hôm nay và hoàn tất các deadline nhé.",
    };
  }
  return {
    greeting: "Cày khuya giữ sức nhé, Kha!",
    subline: "Đừng quên nghỉ mắt một chút và uống ngụm nước khi ôn bài.",
  };
}

const FOCUS_STORAGE_KEY = "studa-focus-mode";

function readInitialFocusMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const saved = window.localStorage.getItem(FOCUS_STORAGE_KEY);
    if (saved === "true") return true;
    if (saved === "false") return false;
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  } catch {
    return false;
  }
}

export function useFocusMode() {
  const [focusMode, setFocusMode] = useState<boolean>(readInitialFocusMode);

  useEffect(() => {
    document.documentElement.dataset.focusMode = focusMode ? "true" : "false";
    try {
      window.localStorage.setItem(FOCUS_STORAGE_KEY, focusMode ? "true" : "false");
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }, [focusMode]);

  return {
    focusMode,
    toggleFocusMode: () => setFocusMode((prev) => !prev),
    setFocusMode,
  };
}

export function triggerOrigamiCelebration(x?: number, y?: number) {
  if (typeof window === "undefined") return;
  if (document.documentElement.dataset.focusMode === "true") return;
  const cx = x ?? window.innerWidth / 2;
  const cy = y ?? window.innerHeight / 2;
  window.dispatchEvent(new CustomEvent("studa:celebrate", { detail: { x: cx, y: cy } }));
}
