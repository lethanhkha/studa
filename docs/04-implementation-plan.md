# 04 — Kế hoạch Triển khai theo Lát cắt Dọc: **Studa**

> **Tên ứng dụng:** Studa — Ứng dụng ghi chú học tập cá nhân (Web & Android)  
> **Phiên bản tài liệu:** v1.0 (Gate 4 — Chờ duyệt)  
> **Tài liệu nguồn (Single Source of Truth):**
> - [01-product-prd.md](./01-product-prd.md) (Đã duyệt Gate 1)
> - [02-system-architecture.md](./02-system-architecture.md) (Đã duyệt Gate 2)
> - [DESIGN.md](./DESIGN.md) & [03-ux-flows-wireframes.md](./03-ux-flows-wireframes.md) (Đã duyệt Gate 3)  
> **Ngày lập:** 29/12/2026

---

## 1. Global Constraints (Ràng buộc toàn dự án)

Mọi lát cắt từ `S0` đến `S6` đều bắt buộc tuân thủ:

- **Single-user fail-closed auth:** 1 tài khoản chủ duy nhất (băm `Argon2id`, **không có `/register`**), session token băm `SHA-256` trong `auth_sessions`; thiếu `DATABASE_URL`, `AUTH_SECRET`, `UPLOAD_DIR` hoặc `CORS_ORIGINS` khi khởi động server thì thoát lỗi ngay (`exit 1`).
- **PostgreSQL least-privilege:** tách role `studa_app` (chỉ DML) và `studa_migrate` (DDL); mọi truy vấn qua Drizzle parameterized queries, validate toàn bộ biên API bằng Zod.
- **Offline-first (< 100ms):** Mọi thao tác đọc/tạo/sửa/tìm kiếm chạy trực tiếp trên **Dexie.js (IndexedDB)** và xếp hàng vào `sync_outbox`.
- **Upload hardening:** Chặn cứng ở cả client lẫn server — Ảnh (`JPG`, `JPEG`, `PNG`, `WEBP`) **≤ 10 MB**, `PDF` **≤ 25 MB**, **cấm tuyệt đối `SVG`**, kiểm tra magic bytes, lưu tên file UUID trong `/data/uploads` ngoài webroot kèm header `X-Content-Type-Options: nosniff`.
- **Hạ tầng VPS đơn & Zero-Downtime:** Gộp Hono API + Static SPA thành 1 container `studa-web:3300` (`mem_limit: 192m`), không đặt `container_name`, có `GET /api/v1/health` và xử lý graceful shutdown (`SIGINT`/`SIGTERM`).
- **Tuân thủ `DESIGN.md`:** `Be Vietnam Pro` + `JetBrains Mono` (`tabular-nums`) + `KaTeX`, Semantic Color Tokens (Light & Dark mode), icon **Lucide** nét mảnh `1.5px`, đủ 4 trạng thái UI (`Loading`, `Empty`, `Error`, `Populated`), tuyệt đối không AI slop.

---

## 2. Review Focus (5 chế độ lỗi thực tế bắt buộc khóa bằng test)

1. **Đồng sửa 1 ghi chú khi offline trên Web & Android:** Không ghi đè im lặng — giữ bản có `updated_at` mới hơn làm bản chính và tự tạo bản sao `[Xung đột] <Tiêu đề>` (`is_conflict_copy = true`) chứa bản còn lại.
2. **Phiên đăng nhập hết hạn (`401`) khi đang soạn offline:** Không đá văng người dùng khỏi màn hình soạn thảo; giữ nguyên toàn bộ `sync_outbox`, hiện banner nhắc đăng nhập lại và tự đồng bộ tiếp sau khi login thành công.
3. **Upload file giả mạo MIME hoặc quá dung lượng:** File `.svg`/`.exe` đổi đuôi `.jpg`, hoặc file PDF `> 25 MB` phải bị từ chối sạch (`415` / `413`), giữ nguyên bản nháp ghi chú đang soạn.
4. **Xóa mềm Môn học có nhiều Chương & Ghi chú:** Cascade `deleted_at` cho toàn bộ cây con vào Thùng rác **30 ngày** và khôi phục trọn cây nguyên vẹn mà không mồ côi ghi chú.
5. **Công thức `KaTeX` hoặc code block dài trên màn hình Android `360px`:** Khối cuộn ngang cục bộ (`overflow-x: auto`), tuyệt đối không làm tràn ngang viewport.

---

## 3. Lộ trình Triển khai theo Lát cắt dọc (`S0` → `S6`)

Mỗi lát cắt đều đi xuyên suốt từ **Giao diện → Dexie Local Store → API → PostgreSQL**, kèm kiểm thử tự động, Visual QA và **1 atomic commit** sau khi bạn nghiệm thu.

### Bước 0 (`S0`) — Nền tảng Dự án (Foundation)
- **Mục tiêu:** Dựng khung monorepo chạy được local, DB migration đầu tiên, xác thực chủ sở hữu và vỏ giao diện Responsive theo đúng `DESIGN.md`.
- **Phạm vi file chính:**
  - Root: `package.json` (npm workspaces), `tsconfig.base.json`, `docker-compose.dev.yml`, `.env.example`, `eslint.config.*`.
  - `shared/`: `constants.ts` (giới hạn `10 MB`/`25 MB`, enum), `schemas/` (Zod schema nền).
  - `server/`: `src/db/schema.ts`, `src/db/seed-owner.ts`, `drizzle.config.ts`, `src/middleware/{auth,cors,rate-limit,error}.ts`, `src/routes/{health,auth}.ts`, `src/index.ts` (fail-closed env + graceful shutdown).
  - `client/`: cấu hình Vite 6 + Tailwind 4, CSS tokens Light/Dark từ `DESIGN.md`, bộ UI primitives (`Button`, `Input`, `Modal`, `Badge`, `Skeleton`, `SyncPill`), Dexie DB schema + `auth` flow, App Shell Responsive (Desktop 3 cột / Mobile 4 tab Bottom Nav).
- **Hợp đồng kết nối:** Xuất `apiClient`, `studaDb` (Dexie), `AuthGuard`, token CSS `--bg-*`/`--accent-*`/`--status-*` cho các lát cắt `S1..S6`.
- **Nghiệm thu:** `TC-01`, `TC-02`, `TC-03`.
- **Commit mốc:** `feat(foundation): scaffold monorepo, auth, db schema and app shell`.

---

### Lát cắt 1 (`S1`) — Cây Học kỳ, Môn học, Chương & Thùng rác 30 ngày
- **Mục tiêu:** Quản lý đầy đủ cấu trúc `Học kỳ → Môn học → Chương/Buổi học` hoạt động offline-first và bảo vệ dữ liệu bằng Thùng rác mềm 30 ngày.
- **Phạm vi file chính:**
  - `shared/src/schemas/hierarchy.ts`
  - `client/src/features/tree/` (`SemesterPicker`, `SubjectTree`, `ChapterList`, `SubjectModal`)
  - `client/src/features/trash/` (`TrashView` + đếm ngược 30 ngày + `Khôi phục` / `Xóa vĩnh viễn`)
  - `client/src/lib/repositories/hierarchy-repo.ts` (ghi Dexie + xếp hàng `sync_outbox` + soft-delete cascade)
- **Hợp đồng kết nối:** Xuất `useActiveSemester()`, `useSubjectTree()`, `deleteSubjectCascade(subjectId)`, `restoreEntity(entity, id)` cho `S2` và `S5`.
- **Nghiệm thu:** `TC-04`, `TC-05`.
- **Commit mốc:** `feat(hierarchy): add semesters, subjects, chapters and 30-day trash`.

---

### Lát cắt 2 (`S2`) — Trình soạn thảo Ghi chú Học tập (TipTap Core Editor)
- **Mục tiêu:** Trải nghiệm viết ghi chú học thuật mượt mà với Markdown shortcuts, checklist, code block, công thức toán LaTeX (`KaTeX`), Tag và Ghim.
- **Phạm vi file chính:**
  - `shared/src/schemas/note.ts`
  - `client/src/features/notes/` (`NoteListPanel`, `NoteCard`, `NoteEditor`, `EditorToolbar`, `TagInput`)
  - `client/src/lib/editor/` (cấu hình TipTap extensions: Heading H1–H3, TaskList, CodeBlock `lowlight`, `KaTeX` math node, hàm trích xuất `extractPlainText(doc)`)
  - `client/src/lib/repositories/note-repo.ts` (auto-save debounce 300ms vào Dexie + `sync_outbox`)
- **Hợp đồng kết nối:** Xuất `extractPlainText(contentJson)` và `useNoteEditor(noteId)` (chứa slot mở rộng node Ảnh/PDF cho `S3`).
- **Nghiệm thu:** `TC-06`, `TC-07`.
- **Commit mốc:** `feat(editor): add TipTap study note editor with KaTeX and code blocks`.

---

### Lát cắt 3 (`S3`) — Đính kèm Ảnh chụp bảng & Tài liệu PDF
- **Mục tiêu:** Cho phép chèn/chụp ảnh bảng và đính kèm PDF, kiểm soát chặt dung lượng/magic bytes, cache offline và xem trước trực tiếp trong ghi chú.
- **Phạm vi file chính:**
  - `server/src/routes/attachments.ts`, `server/src/lib/file-guard.ts` (kiểm tra magic bytes, allowlist `JPG/PNG/WEBP/PDF`, cấm `SVG`, lưu UUID ngoài webroot)
  - `client/src/features/attachments/` (`AttachmentToolbarButton`, `ImageCardNode`, `PdfChipNode`, `AttachmentPreviewModal`)
  - `client/src/lib/capacitor/camera-bridge.ts` (chụp ảnh bảng trên Android qua `@capacitor/camera`, fallback input file trên Web)
  - `client/src/lib/repositories/attachment-repo.ts` (cache blob offline trong `file_cache`)
- **Hợp đồng kết nối:** `POST /api/v1/attachments`, `GET /api/v1/attachments/:id/file`, `DELETE /api/v1/attachments/:id`.
- **Nghiệm thu:** `TC-08`, `TC-09`.
- **Commit mốc:** `feat(attachments): support whiteboard photos and PDF with offline cache`.

---

### Lát cắt 4 (`S4`) — Tìm kiếm Nhanh Toàn văn Offline & Bộ lọc
- **Mục tiêu:** Tìm lại đúng buổi học, công thức, code hay file đính kèm trong `< 100ms` mà không cần mạng.
- **Phạm vi file chính:**
  - `client/src/lib/search/vietnamese-search.ts` (chuẩn hóa bỏ dấu tiếng Việt, khớp tiêu đề/nội dung/môn/tag, highlight từ khóa)
  - `client/src/features/search/` (`CommandPaletteModal` phím tắt `Ctrl/Cmd + K` cho Desktop, `SearchTabView` cho Mobile, chip lọc `Đã ghim` / `Có PDF` / `Có ảnh` / theo Môn)
- **Hợp đồng kết nối:** Đọc trực tiếp từ Dexie (`notes`, `subjects`, `tags`, `attachments`), lắng nghe phím tắt toàn cục.
- **Nghiệm thu:** `TC-10`.
- **Commit mốc:** `feat(search): add instant offline Vietnamese full-text search`.

---

### Lát cắt 5 (`S5`) — Lịch nhắc Ôn tập & Deadline theo Môn
- **Mục tiêu:** Theo dõi hạn nộp bài tập và lịch ôn thi gắn trực tiếp với từng môn/ghi chú, có thông báo cục bộ trên Android.
- **Phạm vi file chính:**
  - `shared/src/schemas/reminder.ts`
  - `client/src/features/reminders/` (`RemindersView`, `ReminderFormModal`, `ReminderRow`, badge đếm mục sắp hạn ở Sidebar/Bottom Nav)
  - `client/src/lib/capacitor/notifications-bridge.ts` (đặt/hủy lịch `@capacitor/local-notifications` trên Android; fallback Web Notification khi được cấp quyền)
- **Hợp đồng kết nối:** `useUpcomingReminderCount()` hiển thị badge toàn app; click liên kết ghi chú mở thẳng đúng note trong Editor.
- **Nghiệm thu:** `TC-11`, `TC-12`.
- **Commit mốc:** `feat(reminders): add subject deadlines and Android local notifications`.

---

### Lát cắt 6 (`S6`) — Đồng bộ Cloud 2 chiều, Xung đột, Android APK & Docker CI/CD
- **Mục tiêu:** Hoàn thiện đồng bộ offline ↔ VPS, bảo vệ dữ liệu xung đột/hết hạn phiên, đóng gói Capacitor Android APK và sẵn sàng triển khai zero-downtime.
- **Phạm vi file chính:**
  - `server/src/routes/sync.ts`, `server/src/lib/sync-service.ts` (delta `push/pull`, phát hiện xung đột `version` → giữ bản mới hơn + tạo bản sao `[Xung đột]`)
  - `client/src/lib/sync/sync-engine.ts` (tự động push/pull khi có mạng, retry an toàn, giữ nguyên `sync_outbox` khi gặp `401`)
  - `client/src/features/notes/ConflictBanner.tsx` (mở đối chiếu & chuyển bản sao vào Thùng rác)
  - `android/` (cấu hình **Capacitor 7**, icon/splash Studa, build APK)
  - `Dockerfile` (multi-stage Node.js 22 slim gộp `client/dist` + `server`, `mem_limit: 192m`), `.github/workflows/ci-cd.yml` (`typecheck → lint → test → build → ghcr.io → docker rollout`)
- **Hợp đồng kết nối:** `POST /api/v1/sync/push`, `GET /api/v1/sync/pull?cursor=<iso>&limit=200`.
- **Nghiệm thu:** `TC-13`, `TC-14`, `TC-15`, `TC-16`.
- **Commit mốc:** `feat(sync,mobile,ci): add delta sync, conflict copy, Capacitor APK and Docker CI/CD`.

---

## 4. Ma trận Mã ca Nghiệm thu (`TC-01` → `TC-16`)

| Mã ca | Lát cắt | Kịch bản kiểm thử (Đầu vào → Thao tác) | Kết quả mong đợi | Loại test |
|---|---|---|---|---|
| `TC-01` | `S0` | Khởi động server khi thiếu `AUTH_SECRET` hoặc `DATABASE_URL`. | Server báo lỗi rõ và thoát ngay (`exit 1`), không chạy fallback cứng. | Integration |
| `TC-02` | `S0` | Đăng nhập sai mật khẩu liên tiếp; sau đó đăng nhập đúng tài khoản chủ. | Sai trả `401` và bị rate-limit sau ngưỡng; đúng cấp HttpOnly cookie (Web) / Bearer token (Android). | Integration |
| `TC-03` | `S0` | Mở app ở viewport Desktop `1280px` & Mobile `390px`, chuyển Light ↔ Dark mode. | Đúng layout 3 cột / 4 tab, font `Be Vietnam Pro` không vỡ dấu tiếng Việt, màu đúng `DESIGN.md`. | Visual QA |
| `TC-04` | `S1` | Tạo Học kỳ → Môn học (chọn màu) → 2 Chương khi đang offline rồi tải lại trang. | Dữ liệu còn nguyên từ Dexie, hiển thị đúng thứ tự và chấm màu. | E2E |
| `TC-05` | `S1` | Xóa mềm Môn học đang có 2 Chương & 5 Ghi chú → vào Thùng rác 30 ngày bấm Khôi phục. | Cây con ẩn khỏi danh sách chính; sau khôi phục toàn bộ 2 Chương & 5 Ghi chú trở lại nguyên vẹn. | Unit + E2E |
| `TC-06` | `S2` | Soạn ghi chú bằng phím tắt `#`, `- [ ]`, code block TypeScript, công thức `$$O(n \log n)$$`. | Render đẹp, gõ xong tự lưu vào Dexie; tải lại trang giữ nguyên cấu trúc và `content_text`. | E2E |
| `TC-07` | `S2` | Ghim 1 ghi chú, gắn 2 tag, mở công thức LaTeX/code dài trên màn hình `360px`. | Ghi chú ghim luôn ở đầu; công thức/code cuộn ngang cục bộ, không vỡ khung mobile. | Visual QA |
| `TC-08` | `S3` | Chèn ảnh PNG hợp lệ (`< 10 MB`) và PDF (`< 25 MB`); ngắt mạng rồi mở lại ghi chú. | Upload lưu UUID ngoài webroot, có `nosniff`; offline vẫn xem lại được từ cache cục bộ. | Integration + E2E |
| `TC-09` | `S3` | Thử upload file `.svg` đổi đuôi `.jpg` hoặc file PDF `> 25 MB`. | Bị chặn sạch (`415` / `413`), báo rõ giới hạn, **không mất** nội dung ghi chú đang gõ. | Integration |
| `TC-10` | `S4` | Nhấn `Ctrl+K` gõ từ khóa tiếng Việt không dấu (vd `"cay nhi phan"`) + lọc chip `Có PDF`. | Trả đúng ghi chú trong `< 100ms` khi offline, làm nổi bật từ khóa khớp. | Unit + E2E |
| `TC-11` | `S5` | Tạo deadline gắn môn học + link ghi chú ôn tập; đánh dấu hoàn thành. | Phân đúng nhóm `Quá hạn`/`Hôm nay`/`Sắp tới`/`Đã xong`; cập nhật badge số lượng tức thì. | E2E |
| `TC-12` | `S5` | Đặt nhắc việc trên bản Android APK trước hạn 1 phút. | Nhận thông báo cục bộ đúng giờ kể cả khi tắt Wi-Fi/4G. | Android |
| `TC-13` | `S6` | Tắt mạng → tạo 2 ghi chú trên Android → bật mạng lại → mở Web. | Tự động `push`/`pull` đồng bộ 2 chiều, trạng thái chuyển `Đã đồng bộ`. | E2E |
| `TC-14` | `S6` | Ngắt mạng cả Web & Android, cùng sửa 1 ghi chú khác nội dung rồi bật mạng lần lượt. | Giữ bản `updated_at` mới hơn + tự tạo bản sao `[Xung đột]`, hiện banner đối chiếu, **không mất chữ**. | Integration + E2E |
| `TC-15` | `S6` | Phiên đăng nhập hết hạn (`401`) khi đang có thay đổi trong `sync_outbox`. | Giữ nguyên outbox cục bộ, hiện banner nhắc đăng nhập lại; sau khi login tự đẩy đủ thay đổi lên server. | Integration |
| `TC-16` | `S6` | Build production Docker image (`mem_limit: 192m`) và kiểm tra `/api/v1/health` + `SIGTERM`. | Image build xanh, `/api/v1/health` trả `200 OK`, đóng server gọn gàng không lỗi. | CI / Docker |

---

## 5. Quy ước Kiểm chứng & Bàn giao Mỗi Lát cắt (Pha 5)

Trước khi bàn giao từng lát cắt (`S0` → `S6`), bắt buộc chạy đủ và báo cáo rõ:
1. Kiểm tra kỹ thuật: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
2. **Visual QA trên trình duyệt thật:** chụp & soi cả **Desktop (`1280px`)** và **Mobile (`390px`)**, kiểm tra đủ 4 trạng thái UI (`loading`, `empty`, `error`, `populated`) và đối chiếu [DESIGN.md](./DESIGN.md).
3. Báo cáo trạng thái từng mã ca `TC-xx` (`PASS` / `FAIL` / `CHƯA KIỂM TRA`), chỉ **atomic commit** sau khi bạn xác nhận đạt yêu cầu.
