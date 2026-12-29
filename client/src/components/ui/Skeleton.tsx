export interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = "h-4 w-full" }: SkeletonProps) {
  return (
    <div
      className={`animate-pulse rounded-[6px] ${className}`}
      style={{ backgroundColor: "var(--bg-elevated)" }}
      aria-hidden="true"
    />
  );
}
