interface CapacitorCameraPlugin {
  getPhoto: (options: {
    quality: number;
    resultType: "base64";
    source: "PROMPT";
    allowEditing?: boolean;
  }) => Promise<{ base64String?: string; format?: string }>;
}

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      Camera?: CapacitorCameraPlugin;
    };
  };
}

function base64ToFile(base64: string, format: string | undefined): File {
  const normalizedFormat = (format ?? "jpeg").toLowerCase();
  const mimeType =
    normalizedFormat === "png"
      ? "image/png"
      : normalizedFormat === "webp"
        ? "image/webp"
        : "image/jpeg";
  const ext = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], `whiteboard-${Date.now()}.${ext}`, { type: mimeType });
}

function openFileInput(accept: string, capture?: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    if (capture) {
      input.setAttribute("capture", capture);
    }
    input.style.display = "none";

    let settled = false;
    const finish = (file: File | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(file);
    };

    input.addEventListener("change", () => {
      finish(input.files?.[0] ?? null);
    });
    input.addEventListener("cancel", () => finish(null));

    document.body.appendChild(input);
    input.click();
  });
}

export async function pickWhiteboardPhoto(): Promise<File | null> {
  const win = window as CapacitorWindow;
  const cameraPlugin = win.Capacitor?.Plugins?.Camera;
  if (win.Capacitor?.isNativePlatform?.() && cameraPlugin) {
    try {
      const result = await cameraPlugin.getPhoto({
        quality: 85,
        resultType: "base64",
        source: "PROMPT",
        allowEditing: false,
      });
      if (!result.base64String) return null;
      return base64ToFile(result.base64String, result.format);
    } catch {
      return null;
    }
  }
  return openFileInput("image/jpeg,image/png,image/webp", "environment");
}

export function pickPdfDocument(): Promise<File | null> {
  return openFileInput("application/pdf");
}
