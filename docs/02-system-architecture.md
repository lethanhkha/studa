# 02 — Kiến trúc Hệ thống & Công nghệ: **Studa**

> **Tên ứng dụng:** Studa  
> **Phiên bản tài liệu:** v1.0 (Gate 2 — Chờ duyệt)  
> **Tài liệu liên quan:** [01-product-prd.md](./01-product-prd.md)  
> **Ngày lập:** 29/12/2026  
> **Lưu ý bảo mật:** Tài liệu không chứa IP thật, mật khẩu, token hay nội dung `.env` — chỉ dùng placeholder (`<domain>`, `<vps-host>`, `<owner>`).

---

## 1. Quyết định Kiến trúc & Tech Stack (ADR)

Toàn bộ stack được chọn theo 3 tiêu chí: **đồng bộ với hệ sinh thái quen thuộc trên máy/VPS**, **nhẹ RAM trên VPS đơn (`mem_limit: 192m`)**, và **hỗ trợ offline-first + đóng gói Android mượt từ 1 codebase duy nhất**.

| Tầng | Công nghệ chọn | Lý do chọn | Đánh đổi (Trade-offs) |
|---|---|---|---|
| **Monorepo** | `npm workspaces` (`client/`, `server/`, `shared/`, `docs/`) | Không cần cài thêm Turborepo/Nx; chia sẻ trực tiếp kiểu TypeScript và Zod schema giữa Web, Android và API. | Script build chạy tuần tự (`shared` → `client`/`server`), chấp nhận được với quy mô 1 app cá nhân. |
| **Frontend (Web + Android)** | React 19 + TypeScript + Vite 6 + Tailwind CSS 4 + TanStack Query | Khởi động nhanh, bundle gọn, tương thích tốt với token màu/spacing từ `DESIGN.md`. | Cần tự cấu hình Service Worker/caching hợp lý để chạy Web offline mượt. |
| **Trình soạn thảo** | **TipTap** (ProseMirror) | Hỗ trợ sẵn phím tắt Markdown (`#`, `- [ ]`, code fence), Heading H1–H3, TaskList, CodeBlock (`lowlight`), công thức toán LaTeX (`KaTeX`), custom node cho Ảnh & PDF. | Lưu đồng thời `content_json` (render/chỉnh sửa chuẩn) và `content_text` (tìm kiếm toàn văn offline/server). |
| **Offline-First Local Store** | **Dexie.js** (IndexedDB) | Lưu trọn bộ cây học tập, ghi chú, hàng đợi `sync_outbox` và cache blob đính kèm ngay trên thiết bị; thao tác đọc/viết/tìm kiếm < 100ms kể cả khi mất mạng. | Cần viết lớp đồng bộ delta hai chiều và xử lý xung đột cẩn thận thay vì chỉ gọi REST trực tiếp. |
| **Mobile Android** | **Capacitor 7** (`@capacitor/camera`, `filesystem`, `local-notifications`, `network`, `preferences`) | Tái sử dụng 100% UI/Logic của Web thành file APK thật, có camera chụp bảng, lưu file offline và thông báo cục bộ đúng giờ. | Hiệu năng cuộn danh sách rất dài hơi kém native thuần; tối ưu bằng virtual list nếu vượt vài trăm ghi chú/môn. |
| **Backend + Static SPA** | **Hono** (Node.js 22) + **Drizzle ORM** + **Zod** + **PostgreSQL 16** (1 container duy nhất) | Hono rất nhẹ, gộp phục vụ `/api/v1/*` và file tĩnh `client/dist` giúp chỉ tốn **1 container (`mem_limit: 192m`)**, cổng nội bộ `3300`. | Khi scale rất lớn mới cần tách CDN/static riêng; ở quy mô 1 người dùng thì gọn và ổn định nhất. |
| **Storage đính kèm** | Docker Volume `apps_studa_uploads` mount tại `/data/uploads` (ngoài webroot) | Tự chủ dữ liệu 100%, không tốn phí S3/R2, tích hợp thẳng vào luồng backup VPS hằng ngày. | Dung lượng phụ thuộc SSD của VPS; kiểm soát bằng giới hạn ảnh ≤ 10 MB, PDF ≤ 25 MB. |

---

## 2. Kiến trúc Tổng thể & Luồng Đồng bộ Offline-First

### 2.1. Sơ đồ kiến trúc tổng thể

```mermaid
flowchart LR
    subgraph Clients["Thiết bị Người dùng (Offline-First)"]
        Web["Web Browser (Laptop)<br/>React 19 + TipTap"]
        Android["Android APK (Capacitor 7)<br/>Camera + Local Notifications"]
        LocalDB[("Dexie.js (IndexedDB)<br/>+ sync_outbox + file cache")]
        Web <--> LocalDB
        Android <--> LocalDB
    end

    Caddy["infra-caddy (HTTPS)<br/>studa.<domain>"]
    App["studa-web:3300<br/>Hono API + Static SPA<br/>(mem_limit: 192m)"]
    PG[("infra-postgres<br/>studa_db (PostgreSQL 16)")]
    Vol[("Volume: apps_studa_uploads<br/>/data/uploads")]

    Clients <-->|"HTTPS JSON / Multipart"| Caddy
    Caddy <-->|"web_net"| App
    App <-->|"Drizzle (role: studa_app)"| PG
    App <-->|"File I/O (UUID key)"| Vol
```

### 2.2. Luồng đồng bộ hai chiều & Xử lý xung đột (Delta Sync)

```mermaid
sequenceDiagram
    participant C as Client (Web / Android + Dexie)
    participant S as studa-web API (Hono)
    participant DB as PostgreSQL (studa_db)

    Note over C: Người dùng tạo/sửa ghi chú khi Offline
    C->>C: Lưu tức thì vào Dexie + ghi mục vào sync_outbox

    Note over C: Khi có mạng / mở app / nhấn Đồng bộ
    C->>S: POST /api/v1/sync/push (batches from sync_outbox)
    S->>DB: Kiểm tra version & updated_at theo từng bản ghi

    alt Không xung đột (version khớp hoặc bản ghi mới)
        S->>DB: Upsert bản ghi, tăng version = version + 1, gán server updated_at
        S-->>C: accepted[] + serverCursor mới
    else Xung đột (cùng note bị sửa trên 2 thiết bị)
        S->>DB: So sánh updated_at: giữ bản mới hơn làm bản chính
        S->>DB: Tạo bản sao "[Xung đột] <Tiêu đề>" (is_conflict_copy=true) chứa bản còn lại
        S-->>C: accepted[] + conflicts[] (kèm bản sao xung đột)
    end

    C->>S: GET /api/v1/sync/pull?cursor=<last_sync_at>&limit=200
    S->>DB: Lấy mọi thay đổi (kể cả deleted_at != null) sau cursor
    S-->>C: changes[] + nextCursor + hasMore
    C->>C: Cập nhật Dexie, xóa mục outbox đã accepted, lưu nextCursor
```

---

## 3. Mô hình Dữ liệu (PostgreSQL ERD & Dexie Mirror)

### 3.1. Sơ đồ quan hệ thực thể (ERD)

```mermaid
erDiagram
    OWNER_ACCOUNT ||--o{ AUTH_SESSIONS : has
    SEMESTERS ||--o{ SUBJECTS : contains
    SUBJECTS ||--o{ CHAPTERS : contains
    SUBJECTS ||--o{ NOTES : organizes
    CHAPTERS ||--o{ NOTES : groups
    NOTES ||--o{ NOTE_TAGS : tagged_with
    TAGS ||--o{ NOTE_TAGS : used_in
    NOTES ||--o{ ATTACHMENTS : attaches
    SUBJECTS ||--o{ REMINDERS : tracks
    NOTES ||--o{ REMINDERS : links_optional

    OWNER_ACCOUNT {
        uuid id PK
        text email UK
        text password_hash
        timestamptz created_at
    }
    AUTH_SESSIONS {
        uuid id PK
        uuid owner_id FK
        text token_hash UK
        text device_type
        timestamptz expires_at
        timestamptz created_at
    }
    SEMESTERS {
        uuid id PK
        text name
        date start_date
        date end_date
        boolean is_current
        boolean is_archived
        int version
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    SUBJECTS {
        uuid id PK
        uuid semester_id FK
        text code
        text name
        text color_token
        int sort_order
        int version
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    CHAPTERS {
        uuid id PK
        uuid subject_id FK
        text title
        int sort_order
        int version
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    NOTES {
        uuid id PK
        uuid subject_id FK
        uuid chapter_id FK
        text title
        jsonb content_json
        text content_text
        boolean is_pinned
        boolean is_conflict_copy
        uuid conflict_source_id
        int version
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    TAGS {
        uuid id PK
        text name UK
        text slug UK
        int version
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    NOTE_TAGS {
        uuid note_id PK,FK
        uuid tag_id PK,FK
        timestamptz updated_at
        timestamptz deleted_at
    }
    ATTACHMENTS {
        uuid id PK
        uuid note_id FK
        text kind
        text original_name
        text mime_type
        bigint size_bytes
        text storage_key UK
        text sha256
        int version
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
    REMINDERS {
        uuid id PK
        uuid subject_id FK
        uuid note_id FK
        text title
        text kind
        text priority
        timestamptz due_at
        int notify_before_minutes
        boolean is_completed
        int version
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
```

### 3.2. Quy ước chung cho Sync, Soft-Delete & Mirror trên Dexie
- **Khóa chính UUIDv7/UUIDv4 sinh tại client:** cho phép tạo bản ghi mới hoàn toàn khi offline mà không chờ server cấp ID.
- **Trường đồng bộ bắt buộc trên bảng nghiệp vụ:** `created_at`, `updated_at`, `deleted_at` (soft-delete vào Thùng rác **30 ngày**), `version` (`INT` tăng dần mỗi lần ghi thành công).
- **Trường nội dung của `notes`:**
  - `content_json` (`JSONB`): tài liệu gốc TipTap/ProseMirror.
  - `content_text` (`TEXT`): văn bản thuần trích xuất sẵn phục vụ tìm kiếm toàn văn offline (Dexie) và index trên PostgreSQL.
  - `is_conflict_copy` (`BOOLEAN`) + `conflict_source_id` (`UUID NULL`): đánh dấu bản sao xung đột sinh ra khi sửa đồng thời 2 thiết bị.
- **Bảng đính kèm (`attachments`):** `kind` ∈ `{image, pdf}`, lưu `mime_type`, `size_bytes`, `storage_key` (UUID ngẫu nhiên, không dùng tên file gốc trên đĩa) và `sha256` để kiểm tra toàn vẹn/chống trùng lặp cache.
- **Bảng nhắc việc (`reminders`):** `kind` ∈ `{deadline, review}`, `priority` ∈ `{low, medium, high}`, `due_at`, `notify_before_minutes`, `is_completed`.
- **Dexie Mirror (chỉ ở client):** phản chiếu 8 bảng nghiệp vụ trên + 2 bảng cục bộ:
  - `sync_outbox`: danh sách thay đổi chưa đẩy lên server (`op_id`, `entity`, `entity_id`, `payload`, `base_version`, `retries`).
  - `file_cache`: metadata và blob/URI file ảnh/PDF đã cache offline.

### 3.3. Chỉ mục (Index) trọng yếu & Chiến lược Migration
- **Index đồng bộ:** `(updated_at)` trên tất cả bảng nghiệp vụ để `sync/pull` theo `cursor` chạy nhanh.
- **Index truy vấn chính:**
  - `subjects (semester_id, deleted_at, sort_order)`
  - `chapters (subject_id, deleted_at, sort_order)`
  - `notes (subject_id, chapter_id, is_pinned, deleted_at, updated_at DESC)`
  - `reminders (is_completed, due_at, deleted_at)`
  - `attachments (note_id, deleted_at)`
  - `GIN index` trên `notes (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(content_text,'')))` phục vụ search server-side khi cần.
- **Migration (*Expand & Contract* với Drizzle):**
  - Quản lý schema bằng `drizzle-kit generate` và áp dụng bằng role `studa_migrate` riêng biệt.
  - Đợt 1 (*Expand*): chỉ thêm bảng/cột mới (`NULL` hoặc có `DEFAULT`) để container cũ và mới cùng chạy an toàn khi `docker rollout`.
  - Đợt 2 (*Contract*): ở lần deploy kế tiếp sau khi container cũ đã tắt hẳn mới xóa cột không còn dùng. Luôn chạy `pg_dump` trước khi migrate production.

---

## 4. Hợp đồng API (`/api/v1/*`)

### 4.1. Danh sách endpoint

| Method | Endpoint | Auth | Mô tả ngắn |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | Kiểm tra sống và kết nối PostgreSQL cho `docker-rollout` healthcheck. |
| `POST` | `/api/v1/auth/login` | Public (Rate-limited) | Đăng nhập tài khoản chủ; Web trả cookie `HttpOnly; Secure; SameSite=Lax`, Android trả `{ accessToken, expiresAt }`. |
| `POST` | `/api/v1/auth/logout` | Required | Hủy phiên hiện tại trong `auth_sessions` và xóa cookie/token. |
| `GET` | `/api/v1/auth/me` | Required | Trả thông tin phiên hiện tại và trạng thái kết nối. |
| `POST` | `/api/v1/sync/push` | Required | Đẩy lô thay đổi từ `sync_outbox` lên server; trả `accepted[]`, `conflicts[]`, `serverCursor`. |
| `GET` | `/api/v1/sync/pull?cursor=<iso>&limit=200` | Required | Kéo mọi thay đổi (gồm `deleted_at`) có `updated_at > cursor`; trả `changes[]`, `nextCursor`, `hasMore`. |
| `POST` | `/api/v1/attachments` | Required | Upload `multipart/form-data` (ảnh ≤ 10 MB, PDF ≤ 25 MB), kiểm tra magic bytes & lưu vào `/data/uploads`. |
| `GET` | `/api/v1/attachments/:id/file` | Required | Stream file đính kèm (có `X-Content-Type-Options: nosniff` và `Cache-Control: private`). |
| `DELETE` | `/api/v1/attachments/:id` | Required | Đánh dấu soft-delete đính kèm (dọn file vật lý sau khi quá hạn 30 ngày ở Thùng rác). |

### 4.2. Chuẩn phản hồi lỗi & Mã HTTP
Mọi lỗi API trả về một cấu trúc thống nhất (không lộ stack trace hay câu SQL):

```json
{
  "error": {
    "code": "PAYLOAD_TOO_LARGE",
    "message": "File PDF vượt quá giới hạn 25 MB.",
    "requestId": "req_01j...",
    "details": { "maxBytes": 26214400 }
  }
}
```

- `400`: Dữ liệu không hợp lệ (lỗi Zod validation).
- `401`: Chưa đăng nhập hoặc phiên hết hạn (client vẫn giữ dữ liệu cục bộ & nhắc đăng nhập lại).
- `409`: Xung đột phiên bản (trả kèm dữ liệu đối chiếu nếu gọi thao tác đơn lẻ).
- `413`: File vượt dung lượng cho phép (`image > 10 MB` hoặc `pdf > 25 MB`).
- `415`: Định dạng/MIME/magic bytes không nằm trong allowlist.
- `500`: Lỗi hệ thống nội bộ (log đầy đủ trên server kèm `requestId`).

---

## 5. Nền tảng Bảo mật Single-User

Áp dụng chọn lọc theo chuẩn bảo mật nhiều lớp trong workspace cho quy mô 1 chủ sở hữu:

1. **Fail-closed startup:** Khi server khởi động, nếu thiếu `DATABASE_URL`, `AUTH_SECRET`, `UPLOAD_DIR` hoặc `CORS_ORIGINS` thì ghi log lỗi rõ và **thoát ngay (`exit 1`)**, không tự fallback giá trị cứng.
2. **Xác thực 1 chủ sở hữu:**
   - Không có endpoint `/register` công khai; tài khoản duy nhất được khởi tạo qua lệnh seed từ biến môi trường.
   - Mật khẩu băm bằng **Argon2id**; session token lưu dạng băm `SHA-256` trong `auth_sessions`.
   - Rate-limit chống brute-force cho `POST /api/v1/auth/login` bằng **in-memory bounded store có TTL và giới hạn số key** (không cần triển khai Redis riêng).
3. **PostgreSQL least-privilege:** Tách riêng role `studa_app` (chỉ có `SELECT, INSERT, UPDATE, DELETE`) và role `studa_migrate` (quyền DDL khi chạy migration).
4. **Kiểm tra đầu vào & Chống SQLi:** Validate toàn bộ body/query/params bằng **Zod**; mọi truy vấn đi qua Drizzle parameterized queries, **cấm** nối chuỗi SQL.
5. **Upload hardening (Ảnh chụp bảng & PDF):**
   - Kiểm tra đồng thời phần mở rộng, MIME header **và magic bytes** thực tế của file.
   - Allowlist chặt: `image/jpeg`, `image/png`, `image/webp` (≤ 10 MB); `application/pdf` (≤ 25 MB). **Cấm tuyệt đối `SVG`**, HTML hoặc file thực thi.
   - Đổi tên file lưu trên ổ đĩa thành UUID ngẫu nhiên trong `/data/uploads` (ngoài webroot); trả header `X-Content-Type-Options: nosniff`.
6. **CORS chặt:** Chỉ cho phép origin Web `https://studa.<domain>` và các origin nội bộ của Capacitor Android (`https://localhost`, `capacitor://localhost`).
7. **Vệ sinh mã nguồn & Git:** Chặn `.env`, key ký APK (`*.keystore`, `*.jks`), file dump DB trong `.gitignore`.

---

## 6. Hạ tầng Triển khai Self-Host VPS + Docker & CI/CD

Kiến trúc bám sát chuẩn vận hành single-VPS hiện hữu:

- **Mạng & Tài nguyên Docker:**
  - Tham gia mạng dùng chung `web_net`.
  - Kết nối tới database dùng chung `infra-postgres` (database riêng `studa_db`, role `studa_app`).
  - Định tuyến HTTPS qua `infra-caddy` bằng `reverse_proxy studa-web:3300` tại `studa.<domain>`.
  - Giới hạn bộ nhớ container: `mem_limit: 192m`.
  - **Không đặt `container_name:`** cho service `studa-web` để plugin `docker-rollout` có thể scale tạm 2 container song song khi cập nhật.
- **Zero-Downtime & Graceful Shutdown:**
  - Healthcheck `GET http://127.0.0.1:3300/api/v1/health` (chu kỳ `5s`, timeout `3s`, `retries: 10`).
  - Bắt tín hiệu `SIGINT` / `SIGTERM` để đóng HTTP server và pool DB gọn gàng sau khi hoàn tất request đang mở.
- **CI/CD GitHub Actions (`.github/workflows/ci-cd.yml`):**
  1. Runner GitHub chạy: `npm ci` → `typecheck` → `lint` → `test` → `build`.
  2. Build Docker image (multi-stage, Node.js 22 slim) → push lên `ghcr.io/<owner>/studa` (`latest` và `<sha>`).
  3. SSH vào `<vps-host>` chạy `docker compose pull studa-web && docker rollout studa-web` (không build trực tiếp trên VPS để tránh chiếm CPU/RAM).
- **Sao lưu & Khôi phục:**
  - Bổ sung `studa_db` (dump hằng ngày) và volume `apps_studa_uploads` (đồng bộ tệp đính kèm) vào script backup tự động hiện có trên VPS.
  - Bổ sung `studa` vào danh sách snapshot cấu hình `.env` (chỉ lưu nội bộ trên VPS và bản backup cục bộ ngoài Git).

---

## 7. Cấu trúc Thư mục Monorepo Dự kiến

```text
studa/
├── .github/
│   └── workflows/
│       └── ci-cd.yml            # CI test/build + Push GHCR + docker rollout
├── client/                      # React 19 + Vite 6 + Tailwind 4 + TipTap + Dexie
│   ├── src/
│   │   ├── components/          # UI primitives bám sát docs/DESIGN.md
│   │   ├── features/            # auth, tree, editor, attachments, search, reminders, sync
│   │   ├── lib/                 # dexie db, sync engine, api client, capacitor bridges
│   │   └── main.tsx
│   └── vite.config.ts
├── server/                      # Hono + Drizzle ORM + Zod + Static SPA server
│   ├── src/
│   │   ├── db/                  # schema, migrations, seed owner
│   │   ├── middleware/          # auth, cors, rate-limit, error handler
│   │   ├── routes/              # health, auth, sync, attachments
│   │   └── index.ts             # graceful shutdown + fail-closed env check
│   └── drizzle.config.ts
├── shared/                      # Kiểu dữ liệu TypeScript & Zod schema dùng chung
│   └── src/
│       ├── schemas/             # sync, note, hierarchy, reminder, attachment
│       └── constants.ts         # giới hạn upload (10MB / 25MB), enum trạng thái
├── android/                     # Dự án Capacitor 7 Android (build APK)
├── docs/
│   ├── 01-product-prd.md        # Pha 1 (Đã duyệt Gate 1)
│   ├── 02-system-architecture.md # Pha 2 (Chờ duyệt Gate 2)
│   ├── DESIGN.md                # Pha 3
│   ├── 03-ux-flows-wireframes.md # Pha 3
│   ├── 04-implementation-plan.md # Pha 4
│   ├── 05-qa-release-checklist.md # Pha 6-7
│   └── 06-operations-maintenance.md # Pha 8
├── Dockerfile                   # Multi-stage build gộp client/dist + server
├── docker-compose.dev.yml       # PostgreSQL 16 local cho môi trường dev
├── .env.example                 # Mẫu biến môi trường (không chứa secret)
├── .gitignore
└── package.json                 # npm workspaces
```
