export const GITHUB_REPO = "lethanhkha/studa";
export const VERSION_JSON_URL = `https://github.com/${GITHUB_REPO}/releases/latest/download/version.json`;
export const GITHUB_LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;

export const CURRENT_APP_VERSION =
  typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "1.0.0";
export const CURRENT_VERSION_CODE =
  typeof __APP_VERSION_CODE__ !== "undefined" ? Number(__APP_VERSION_CODE__) : 1;
export const CURRENT_COMMIT_SHA =
  typeof __APP_COMMIT_SHA__ !== "undefined" ? __APP_COMMIT_SHA__ : "dev";

export interface RemoteVersionManifest {
  versionName: string;
  versionCode: number;
  commitSha?: string;
  releaseNotes?: string;
  apkUrl: string;
  publishedAt?: string;
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  currentVersion: string;
  currentVersionCode: number;
  latestVersion: string;
  latestVersionCode: number;
  releaseNotes: string;
  downloadUrl: string;
  publishedAt?: string;
}

export function isNewerRelease(
  remote: { versionCode: number; commitSha?: string },
  current: { versionCode: number; commitSha?: string },
): boolean {
  if (remote.versionCode > current.versionCode) return true;
  if (
    remote.versionCode === current.versionCode &&
    Boolean(remote.commitSha) &&
    Boolean(current.commitSha) &&
    current.commitSha !== "dev" &&
    remote.commitSha !== current.commitSha
  ) {
    return true;
  }
  return false;
}

export async function checkForAppUpdate(
  fetchImpl: typeof fetch = fetch,
  current?: { versionName: string; versionCode: number; commitSha: string },
): Promise<UpdateCheckResult | null> {
  const cur = current ?? {
    versionName: CURRENT_APP_VERSION,
    versionCode: CURRENT_VERSION_CODE,
    commitSha: CURRENT_COMMIT_SHA,
  };

  try {
    const res = await fetchImpl(`${VERSION_JSON_URL}?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as Partial<RemoteVersionManifest>;
      if (
        typeof data.versionName === "string" &&
        data.versionName.length > 0 &&
        typeof data.versionCode === "number" &&
        Number.isFinite(data.versionCode) &&
        typeof data.apkUrl === "string" &&
        data.apkUrl.length > 0
      ) {
        const hasUpdate = isNewerRelease(
          { versionCode: data.versionCode, commitSha: data.commitSha },
          { versionCode: cur.versionCode, commitSha: cur.commitSha },
        );
        return {
          hasUpdate,
          currentVersion: cur.versionName,
          currentVersionCode: cur.versionCode,
          latestVersion: data.versionName,
          latestVersionCode: data.versionCode,
          releaseNotes: data.releaseNotes ?? "",
          downloadUrl: data.apkUrl,
          publishedAt: data.publishedAt,
        };
      }
    }
  } catch {
    // Fall through to GitHub Releases API.
  }

  try {
    const res = await fetchImpl(GITHUB_LATEST_RELEASE_API, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store",
    });
    if (!res.ok) return null;

    const release = (await res.json()) as {
      tag_name?: string;
      body?: string | null;
      published_at?: string;
      assets?: Array<{ name?: string; browser_download_url?: string }>;
    };

    const tag = typeof release.tag_name === "string" ? release.tag_name : "";
    const versionName = tag.replace(/^v/i, "");
    if (!versionName) return null;

    const lastDot = versionName.lastIndexOf(".");
    const parsedCode = Number.parseInt(
      lastDot >= 0 ? versionName.slice(lastDot + 1) : versionName,
      10,
    );
    const versionCode = Number.isFinite(parsedCode) ? parsedCode : 0;

    const apkAsset = release.assets?.find(
      (asset) =>
        typeof asset.name === "string" &&
        asset.name.toLowerCase().endsWith(".apk") &&
        typeof asset.browser_download_url === "string" &&
        asset.browser_download_url.length > 0,
    );
    if (!apkAsset?.browser_download_url) return null;

    const hasUpdate = isNewerRelease(
      { versionCode },
      { versionCode: cur.versionCode, commitSha: cur.commitSha },
    );
    return {
      hasUpdate,
      currentVersion: cur.versionName,
      currentVersionCode: cur.versionCode,
      latestVersion: versionName,
      latestVersionCode: versionCode,
      releaseNotes: release.body ?? "",
      downloadUrl: apkAsset.browser_download_url,
      publishedAt: release.published_at,
    };
  } catch {
    return null;
  }
}

export async function openApkDownload(url: string): Promise<void> {
  if (typeof window === "undefined") return;
  const browserPlugin = (
    window as {
      Capacitor?: {
        Plugins?: {
          Browser?: { open?: (opts: { url: string }) => Promise<void> };
        };
      };
    }
  ).Capacitor?.Plugins?.Browser;

  if (browserPlugin?.open) {
    await browserPlugin.open({ url });
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
