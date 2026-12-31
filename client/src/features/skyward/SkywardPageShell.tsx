import type { ReactNode } from "react";
import { SkywardSceneLoader } from "./SkywardSceneLoader";

export interface SkywardPageShellProps {
  theme: "light" | "dark";
  focusMode: boolean;
  maxWidthClass?: string;
  children: ReactNode;
}

export function SkywardPageShell({
  theme,
  focusMode,
  maxWidthClass = "max-w-[1040px]",
  children,
}: SkywardPageShellProps) {
  return (
    <div className="relative w-full h-full overflow-y-auto skyward-sky-backdrop">
      {/* Full-area 3D Origami Sky Backdrop */}
      <div className="fixed md:sticky top-0 left-0 right-0 h-0 z-0 pointer-events-none">
        <div className="w-full h-[100vh] pointer-events-none">
          <SkywardSceneLoader variant="workspace" theme={theme} disabled={focusMode} />
        </div>
      </div>

      {/* Dotted paper sheen */}
      <div
        className="absolute inset-0 z-0 pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(var(--dot-color) 1.25px, transparent 1.25px)",
          backgroundSize: "26px 26px",
          opacity: 0.45,
        }}
        aria-hidden="true"
      />

      {/* Foreground content */}
      <div
        className={`relative z-10 w-full ${maxWidthClass} mx-auto px-4 py-5 md:px-8 md:py-8 flex flex-col gap-6`}
      >
        {children}
      </div>
    </div>
  );
}
