import type { ReactNode } from "react";

export interface SkywardPageShellProps {
  theme?: "light" | "dark";
  focusMode?: boolean;
  maxWidthClass?: string;
  children: ReactNode;
}

export function SkywardPageShell({
  maxWidthClass = "max-w-[1040px]",
  children,
}: SkywardPageShellProps) {
  return (
    <div className="relative w-full h-full overflow-y-auto bg-transparent">
      {/* Foreground content floating over persistent AppShell 3D sky */}
      <div
        className={`relative z-10 w-full ${maxWidthClass} mx-auto px-4 py-5 md:px-8 md:py-8 flex flex-col gap-6`}
      >
        {children}
      </div>
    </div>
  );
}
