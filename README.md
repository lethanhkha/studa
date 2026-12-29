# Studa — Personal Offline-First Study Notes

Ứng dụng ghi chú học tập cá nhân (chỉ 1 tài khoản chủ sở hữu), hỗ trợ **Web** và **Android (Capacitor 7 APK)**, ưu tiên tốc độ **offline-first (< 100ms)** với đồng bộ 2 chiều lên VPS tự host bằng Docker.

---

## Tính năng chính (MVP v1)

- **Xác thực Single-User Fail-Closed:** 1 tài khoản chủ (`Argon2id` + session băm `SHA-256`), không có đăng ký công khai (`/register` trả `404`), rate-limit chống dò mật khẩu.
- **Cây Học tập & Thùng rác 30 ngày:** `Học kỳ → Môn học (8 màu) → Chương/Buổi học → Ghi chú`, xóa mềm cascade và khôi phục trọn cây trong 30 ngày.
- **Trình soạn thảo TipTap v3:** Markdown shortcuts, H1–H3, checklist, code block tô màu (`lowlight`), công thức toán **LaTeX (`KaTeX`)**, ghim ghi chú, gắn tag tiếng Việt, auto-save `300ms` xuống Dexie (IndexedDB).
- **Ảnh chụp bảng & Tài liệu PDF:** Kiểm tra magic bytes, chặn cứng `SVG`/`HTML`, giới hạn `10 MB` ảnh / `25 MB` PDF, lưu tên file UUID ngoài webroot (`nosniff`), cache offline trong `file_cache`.
- **Tìm kiếm nhanh toàn văn offline (`Ctrl/Cmd + K`):** Khớp tiếng Việt có/không dấu, tô sáng giữ nguyên dấu gốc, lọc theo `Đã ghim`, `Có PDF`, `Có ảnh`, và `Môn học`.
- **Deadline & Nhắc ôn tập theo môn:** Phân 4 nhóm (`Quá hạn`, `Hôm nay`, `Sắp tới`, `Đã xong`), liên kết thẳng tới ghi chú ôn tập, cầu nối `@capacitor/local-notifications` trên Android.
- **Đồng bộ Cloud 2 chiều & Chống mất dữ liệu:** Delta `push/pull` qua `/api/v1/sync/*`, phát hiện xung đột tạo bản sao **`[Xung đột]`** không mất chữ, giữ nguyên `sync_outbox` khi phiên hết hạn (`401`).

---

## Chạy môi trường Local Development

### Yêu cầu
- Node.js `>= 22`, npm `>= 10`
- Docker Desktop (tùy chọn cho PostgreSQL cục bộ; bộ test server chạy sẵn PGlite)

### Các bước
```bash
npm ci
cp .env.example .env
# Điền DATABASE_URL, AUTH_SECRET (>= 32 ký tự), UPLOAD_DIR, CORS_ORIGINS trong .env

docker compose -f docker-compose.dev.yml up -d
npm run db:migrate
npm run db:seed

# Terminal 1 (API server cổng 3300)
npm run dev:server

# Terminal 2 (Vite client)
npm run dev:client
```

---

## Lệnh kiểm chứng

| Lệnh | Mục đích |
|---|---|
| `npm run build -w @studa/shared` | Build Zod schemas & types dùng chung |
| `npm run typecheck` | Kiểm tra kiểu TypeScript cả 3 workspaces |
| `npm run lint` | Chạy ESLint (yêu cầu 0 errors, 0 warnings) |
| `npm test` | Chạy bộ test `server` (PGlite) + `client` (`fake-indexeddb`) |
| `npm run build` | Build production (`shared`, `server`, `client/dist`) |

---

## Triển khai Production (Single VPS + Docker Zero-Downtime)

1. Chuẩn bị file `/opt/apps/studa-web/.env` trên VPS (`chmod 600`) dựa trên `.env.example` — **không commit `.env` lên Git**.
2. Thay `OWNER` bằng GitHub username/org trong [docker-compose.prod.yml](./docker-compose.prod.yml) (không đặt `container_name` để tương thích `docker rollout`).
3. Trong Caddyfile trên VPS, trỏ reverse proxy vào service name nội bộ trên mạng `web_net`:
   ```caddy
   reverse_proxy studa-web:3300
   ```
4. Cấu hình GitHub Actions Secrets (`Settings → Secrets and variables → Actions`):
   - `VPS_HOST`
   - `VPS_USER`
   - `VPS_PORT` (mặc định `22`)
   - `VPS_SSH_KEY`
5. Mỗi lần push lên nhánh `main`, [.github/workflows/ci-cd.yml](./.github/workflows/ci-cd.yml) sẽ chạy:
   `ci (typecheck, lint, test, build)` → build & push `ghcr.io/<repo>` → SSH chạy `docker compose pull studa-web && docker rollout studa-web`.

---

## Đóng gói Android APK (Capacitor 7)

Cấu hình đã sẵn tại [client/capacitor.config.ts](./client/capacitor.config.ts):

```bash
cd client
npm run build
npm install @capacitor/core @capacitor/android @capacitor/camera @capacitor/local-notifications
npm install -D @capacitor/cli
npx cap add android
npx cap sync android
npx cap open android
```

---

## Tài liệu dự án (`docs/`)

1. [01-product-prd.md](./docs/01-product-prd.md) — Yêu cầu sản phẩm (Gate 1)
2. [02-system-architecture.md](./docs/02-system-architecture.md) — Kiến trúc hệ thống, ADR, ERD & API (Gate 2)
3. [DESIGN.md](./docs/DESIGN.md) — Hệ thống thiết kế Light/Dark & Tokens (Gate 3)
4. [03-ux-flows-wireframes.md](./docs/03-ux-flows-wireframes.md) — Luồng UX & Wireframes (Gate 3)
5. [04-implementation-plan.md](./docs/04-implementation-plan.md) — Lộ trình lát cắt `S0` → `S6` & ma trận `TC-01..TC-16` (Gate 4)
6. [05-qa-release-checklist.md](./docs/05-qa-release-checklist.md) — Báo cáo QA, bảo mật & nghiệm thu (Gate 5)
7. [06-operations-maintenance.md](./docs/06-operations-maintenance.md) — Hướng dẫn vận hành, sao lưu & bảo trì (Pha 8)
