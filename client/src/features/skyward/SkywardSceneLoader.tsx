import { Component, Suspense, lazy, type ReactNode } from "react";
import type { SkywardSceneVariant } from "./SkywardScene3D";

const LazySkywardScene3D = lazy(() => import("./SkywardScene3D"));

interface SceneErrorBoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  SceneErrorBoundaryState
> {
  state: SceneErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SceneErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function StaticOrigamiFallback({ variant }: { variant: SkywardSceneVariant }) {
  const isMini = variant === "mini";
  return (
    <div
      className="w-full h-full flex items-center justify-center pointer-events-none select-none"
      aria-hidden="true"
    >
      <svg
        width={isMini ? "96" : "160"}
        height={isMini ? "72" : "120"}
        viewBox="0 0 120 90"
        fill="none"
        className="animate-origami-float opacity-75"
      >
        <path
          d="M12 46L108 16L62 76L48 52L12 46Z"
          fill="var(--bg-surface)"
          stroke="var(--accent-primary)"
          strokeWidth="2"
        />
        <path d="M108 16L48 52L56 68L108 16Z" fill="var(--accent-soft)" />
        <path d="M108 16L62 76L48 52L108 16Z" fill="var(--coral-punch)" fillOpacity="0.22" />
      </svg>
    </div>
  );
}

export interface SkywardSceneLoaderProps {
  variant: SkywardSceneVariant;
  theme: "light" | "dark";
  disabled?: boolean;
  cameraShift?: number;
}

export function SkywardSceneLoader({
  variant,
  theme,
  disabled = false,
  cameraShift = 0,
}: SkywardSceneLoaderProps) {
  const fallback = <StaticOrigamiFallback variant={variant} />;
  if (disabled) {
    return fallback;
  }

  return (
    <SceneErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <LazySkywardScene3D variant={variant} theme={theme} cameraShift={cameraShift} />
      </Suspense>
    </SceneErrorBoundary>
  );
}
