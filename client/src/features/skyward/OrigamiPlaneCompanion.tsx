export interface OrigamiPlaneCompanionProps {
  className?: string;
  size?: number;
  accent?: "blue" | "coral" | "gold";
}

const PALETTE = {
  blue: {
    top: "#FFFFFF",
    mid: "#DBEAFE",
    fold: "#2563EB",
    stroke: "#1D4ED8",
  },
  coral: {
    top: "#FFF5F2",
    mid: "#FFD5C9",
    fold: "#FF6B4A",
    stroke: "#E04F30",
  },
  gold: {
    top: "#FFFDF0",
    mid: "#FEF08A",
    fold: "#F59E0B",
    stroke: "#D97706",
  },
};

export function OrigamiPlaneCompanion({
  className = "",
  size = 24,
  accent = "coral",
}: OrigamiPlaneCompanionProps) {
  const colors = PALETTE[accent];

  return (
    <span
      className={`origami-companion inline-flex items-center justify-center pointer-events-none select-none ${className}`}
      style={{
        width: size,
        height: size,
        filter: "drop-shadow(0 3px 4px rgba(26, 33, 56, 0.22))",
      }}
      aria-hidden="true"
    >
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <path
          d="M3 15.5L29 4L17 28L13 18.5L3 15.5Z"
          fill={colors.top}
          stroke={colors.stroke}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M29 4L13 18.5L15 24L29 4Z" fill={colors.fold} />
        <path d="M29 4L17 28L13 18.5L29 4Z" fill={colors.mid} fillOpacity="0.65" />
      </svg>
    </span>
  );
}
