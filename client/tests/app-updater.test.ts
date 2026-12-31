import { describe, expect, it, vi } from "vitest";
import {
  GITHUB_LATEST_RELEASE_API,
  VERSION_JSON_URL,
  checkForAppUpdate,
  isNewerRelease,
} from "../src/lib/capacitor/app-updater";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("isNewerRelease", () => {
  it("returns true when remote versionCode is higher", () => {
    expect(isNewerRelease({ versionCode: 5 }, { versionCode: 4 })).toBe(true);
  });

  it("returns true when versionCode is equal and commit SHAs differ", () => {
    expect(
      isNewerRelease(
        { versionCode: 5, commitSha: "abc1234" },
        { versionCode: 5, commitSha: "def5678" },
      ),
    ).toBe(true);
  });

  it("returns false when versionCode and commit SHA are equal", () => {
    expect(
      isNewerRelease(
        { versionCode: 5, commitSha: "abc1234" },
        { versionCode: 5, commitSha: "abc1234" },
      ),
    ).toBe(false);
  });

  it("returns false when current commit SHA is dev with equal versionCode", () => {
    expect(
      isNewerRelease(
        { versionCode: 5, commitSha: "abc1234" },
        { versionCode: 5, commitSha: "dev" },
      ),
    ).toBe(false);
  });

  it("returns false when remote versionCode is lower", () => {
    expect(
      isNewerRelease(
        { versionCode: 4, commitSha: "abc1234" },
        { versionCode: 5, commitSha: "def5678" },
      ),
    ).toBe(false);
  });
});

describe("checkForAppUpdate", () => {
  it("returns an update when version.json reports a newer build", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith(VERSION_JSON_URL)) {
        return jsonResponse({
          versionName: "1.0.42",
          versionCode: 42,
          commitSha: "abc1234",
          releaseNotes: "Bản mới",
          apkUrl: "https://github.com/lethanhkha/studa/releases/download/v1.0.42/studa.apk",
          publishedAt: "2026-12-31T00:00:00.000Z",
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as unknown as typeof fetch;

    const result = await checkForAppUpdate(fetchMock, {
      versionName: "1.0.10",
      versionCode: 10,
      commitSha: "def5678",
    });

    expect(result).not.toBeNull();
    expect(result?.hasUpdate).toBe(true);
    expect(result?.currentVersion).toBe("1.0.10");
    expect(result?.latestVersion).toBe("1.0.42");
    expect(result?.latestVersionCode).toBe(42);
    expect(result?.releaseNotes).toBe("Bản mới");
    expect(result?.downloadUrl).toContain("studa.apk");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to GitHub latest release API when version.json returns 404", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith(VERSION_JSON_URL)) {
        return new Response("Not Found", { status: 404 });
      }
      if (url === GITHUB_LATEST_RELEASE_API) {
        return jsonResponse({
          tag_name: "v1.0.77",
          body: "Ghi chú phát hành",
          published_at: "2026-12-31T00:00:00.000Z",
          assets: [
            {
              name: "studa-v1.0.77.apk",
              browser_download_url:
                "https://github.com/lethanhkha/studa/releases/download/v1.0.77/studa-v1.0.77.apk",
            },
          ],
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as unknown as typeof fetch;

    const result = await checkForAppUpdate(fetchMock, {
      versionName: "1.0.10",
      versionCode: 10,
      commitSha: "def5678",
    });

    expect(result).not.toBeNull();
    expect(result?.hasUpdate).toBe(true);
    expect(result?.latestVersion).toBe("1.0.77");
    expect(result?.latestVersionCode).toBe(77);
    expect(result?.releaseNotes).toBe("Ghi chú phát hành");
    expect(result?.downloadUrl).toContain("studa-v1.0.77.apk");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns null on network failure", async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;

    const result = await checkForAppUpdate(fetchMock, {
      versionName: "1.0.10",
      versionCode: 10,
      commitSha: "def5678",
    });

    expect(result).toBeNull();
  });
});
