# 05 — Báo cáo Kiểm thử, Bảo mật & Sẵn sàng Phát hành: **Studa** (Gate 5)

> **Phiên bản:** v1.0 MVP (Pha 6 — Chờ duyệt Gate 5)  
> **Commit nguồn:** `36fbae4` (`main` — đã hoàn thành đủ `S0` → `S6`)  
> **Ngày lập:** 29/12/2026

---

## 1. Tổng quan Kiểm chứng Tự động (Production Build & Tests)

| Hạng mục | Lệnh chạy | Kết quả thực tế |
|---|---|---|
| Build package dùng chung | `npm run build -w @studa/shared` | **PASS** (exit `0`) |
| Kiểm tra kiểu tĩnh (3 workspaces) | `npm run typecheck` | **PASS** (exit `0`) |
| Linter toàn dự án | `npm run lint` | **PASS** (**0 errors, 0 warnings**) |
| Kiểm thử Server (PGlite) | `npm run test -w @studa/server` | **PASS** (**9/9** tests — `foundation`, `attachments`, `sync`) |
| Kiểm thử Client (`fake-indexeddb`) | `npm run test -w @studa/client` | **PASS** (**12/12** tests — `hierarchy`, `notes`, `attachments`, `search`, `reminders`, `sync`) |
| Build Production Bundle | `npm run build` | **PASS** (`shared`, `server`, `client/dist`) |

---

## 2. Ma trận Nghiệm thu (`TC-01` → `TC-16`)

| Mã ca | Lát cắt | Nội dung kiểm chứng | Trạng thái | Ghi chú / Bằng chứng |
|---|---|---|---|---|
| `TC-01` | `S0` | Fail-closed env (`DATABASE_URL`, `AUTH_SECRET`) + `/api/v1/health` | **PASS** | `server/tests/foundation.test.ts` |
| `TC-02` | `S0` | Đăng nhập sai bị `401` / rate-limit `429`, không có `/register`, cấp cookie/Bearer | **PASS** | `server/tests/foundation.test.ts` |
| `TC-03` | `S0` | Visual QA Desktop `1280px` & Mobile `390px`, Light ↔ Dark mode | **CHƯA KIỂM TRA** | Cần mở trình duyệt thật kiểm tra trực quan khi duyệt phát hành. |
| `TC-04` | `S1` | Tạo Học kỳ → Môn học → Chương offline, lưu nguyên trong Dexie | **PASS** | `client/tests/hierarchy.test.ts` |
| `TC-05` | `S1` | Xóa mềm Môn học cascade vào Thùng rác 30 ngày & khôi phục nguyên cây | **PASS** | `client/tests/hierarchy.test.ts` |
| `TC-06` | `S2` | TipTap + Markdown/KaTeX/code block + `extractPlainText` + lưu Dexie | **PASS** | `client/tests/notes.test.ts` |
| `TC-07` | `S2` | Ghim lên đầu, gắn/gỡ 2 tag tiếng Việt, xóa mềm & cuộn ngang `360px` | **PASS (logic)** / **CHƯA KIỂM TRA (Visual `360px`)** | Logic Pin/Tag/Trash đã khóa trong `client/tests/notes.test.ts`; CSS `overflow-x: auto` đã đặt cho `pre`, `.math-block`, `.math-inline`. |
| `TC-08` | `S3` | Upload PNG `< 10 MB` & PDF `< 25 MB`, UUID ngoài webroot, `nosniff`, offline `fileCache` | **PASS** | `server/tests/attachments.test.ts` + `client/tests/attachments.test.ts` |
| `TC-09` | `S3` | Chặn `.svg` đổi đuôi `.jpg` (`415`), PDF giả (`415`), quá dung lượng (`413`), giữ nguyên ghi chú | **PASS** | `server/tests/attachments.test.ts` + `client/tests/attachments.test.ts` |
| `TC-10` | `S4` | Tìm kiếm tiếng Việt không dấu `"cay nhi phan"` + chip `Có PDF`, `< 100ms` offline, tô sáng giữ dấu gốc | **PASS** | `client/tests/search.test.ts` (`48ms`) |
| `TC-11` | `S5` | Tạo deadline gắn môn & ghi chú liên kết, phân 4 nhóm, cập nhật badge tức thì | **PASS** | `client/tests/reminders.test.ts` |
| `TC-12` | `S5` | Đặt nhắc việc trên Android APK trước hạn (`@capacitor/local-notifications`) | **PASS (bridge mock)** / **CHƯA KIỂM TRA (thiết bị thật)** | Bridge unit test đạt trong `client/tests/reminders.test.ts`; cần thử trên APK thực. |
| `TC-13` | `S6` | Push/Pull delta 2 chiều giữa offline client & PostgreSQL | **PASS** | `server/tests/sync.test.ts` + `client/tests/sync.test.ts` |
| `TC-14` | `S6` | Đồng sửa offline trên 2 thiết bị → giữ bản mới hơn + tạo bản sao `[Xung đột]` không mất chữ | **PASS** | `server/tests/sync.test.ts` |
| `TC-15` | `S6` | Gặp `401` hết hạn phiên giữ nguyên `sync_outbox`, tự đẩy hết sau re-login | **PASS** | `client/tests/sync.test.ts` |
| `TC-16` | `S6` | Build production Docker image (`mem_limit: 192m`), `/api/v1/health`, `SIGTERM` | **CHƯA KIỂM TRA** | Docker Desktop daemon cục bộ đang tắt; pipeline build & rollout đã cấu hình tại `.github/workflows/ci-cd.yml`. |

---

## 3. Rà soát Bảo mật (Security Audit)

| Hạng mục | Trạng thái | Chi tiết |
|---|---|---|
| Single-user fail-closed auth | **PASS** | Mật khẩu băm `Argon2id`, session token băm `SHA-256`, không có endpoint `/register` (`404`), rate-limit `429` sau 5 lần sai. |
| Bảo vệ tuyến API dữ liệu | **PASS** | Toàn bộ `/api/v1/auth/me`, `/logout`, `/api/v1/attachments/*`, `/api/v1/sync/*` đều bọc `createAuthMiddleware(db)`. |
| Security Headers | **PASS** | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`. |
| Upload Hardening | **PASS** | Kiểm tra magic bytes, chặn `<svg`/`<?xml`/`<html`, giới hạn `10 MB`/`25 MB`, tên file UUID ngoài webroot, `resolveSafeUploadPath` chống path traversal. |
| Quét file `.env` & Secret trong Git | **PASS** | `git ls-files "*.env*"` chỉ có `.env.example`. Quét IP thật (`180.93.*`), token (`ghp_`/`sk-`), private key trong `shared/src`, `server/src`, `client/src`, `.github`, `docs`, `Dockerfile`, `docker-compose.prod.yml`: **0 phát hiện**. |
| Quét rò rỉ trong `client/dist` | **PASS** | Quét `AUTH_SECRET`, `DATABASE_URL`, `password_hash`, `180.93.` trong `client/dist/assets`: **0 phát hiện**. |

---

## 4. Rà soát Giao diện, A11y & Hiệu năng

- **Hệ thống thiết kế (`DESIGN.md`):** Light & Dark semantic tokens (`tokens.css`), font `Be Vietnam Pro` + `JetBrains Mono` (`tabular-nums`) + `KaTeX` offline CSS, icon **Lucide** nét mảnh `1.5px`, không gradient/emoji/glassmorphism.
- **Khả năng tiếp cận (A11y):** Các nút icon đều có `aria-label`, modal có `role="dialog" aria-modal="true"`, cảnh báo lỗi có `role="alert"`, điều hướng nhanh `Ctrl/Cmd+K` / `ArrowUp` / `ArrowDown` / `Enter` / `Esc`.
- **Hiệu năng & Kích thước Bundle:**
  - `client/dist/assets/index-*.css`: **51.01 kB** (gzip: **13.69 kB**)
  - `client/dist/assets/index-*.js`: **1,448.39 kB** (gzip: **438.98 kB**)
  - *Ghi chú tối ưu v1.1:* Nên tách dynamic chunk (`import()`) cho TipTap, `lowlight` và `katex` để giảm main bundle xuống `< 500 kB`.

---

## 5. Kết luận Gate 5

- **Lỗi Blocker / Critical:** **0**
- **Kiểm thử tự động:** **21/21 PASS**
- **Sẵn sàng duyệt Gate 5** để chuyển sang **Pha 7 (Triển khai Production & `README.md`)** và **Pha 8 (`docs/06-operations-maintenance.md`)**.
