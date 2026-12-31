# 02 — Kiến trúc Hệ thống (System Architecture): Studa

> **Tên tài liệu:** 02-system-architecture.md  
> **Phiên bản:** v1.0 Gate 2 — Chờ duyệt  
> **Ngày:** 29/12/2026  
> **Dẫn chiếu:** `docs/01-product-prd.md` (v1.0, Gate 1 — Chờ duyệt)  
> **Mối quan hệ:** Hệ thống này triển khai đúng các yêu cầu của PRD v1.0 (thiết bị cá nhân, offline-first, đồng bộ hai chiều, lưu trữ đính kèm).  
> **Lưu ý bảo mật:** Không chứa bất kỳ IP, mật khẩu, token hay secret thật nào. Sử dụng placeholder `<domain>` và `<vps-host>`.

---

## 1. ADR: Lựa chọn Tech Stack & Đánh đổi (Architecture Decision Records)

### 1.1 Tổng quan cấu trúc Monorepo

Ứng dụng được tổ chức theo **Monorepo npm workspaces** với bốn gói cốt lõi:

| Gói | Vai trò | Công nghệ chính |
|-----|---------|-----------------|
| `client/` | Frontend SPA (Web) | React 19 + TypeScript + Vite 6 + Tailwind CSS 4 + TanStack Query + TipTap |
| `server/` | Backend API + Static SPA gộp | Hono (Node.js 22) + Drizzle ORM + Zod + PostgreSQL 16 |
| `shared/` | Schema & validator dùng chung | Drizzle schema, Zod validators, kiểu TypeScript dùng chung |
| `docs/` | Tài liệu dự án | ADR, PRD, thiết kế UX |

Thiết bị di động đóng gói từ cùng codebase Web:

| Gói | Vai trò | Công nghệ chính |
|-----|---------|-----------------|
| `android/` | Ứng dụng Android APK | Capacitor 7 |

### 1.2 Chi tiết lựa chọn công nghệ

| Thành phần | Lựa chọn | Lý do chọn | Trade-off |
|------------|----------|-------------|-----------|
| **Monorepo** | npm workspaces (`client/`, `server/`, `shared/`, `docs/`) | Một kho nguồn duy nhất, chia type & schema giữa client/server, tái sử dụng tiện ích, build nhanh hơn multi-repo. | Quản lý `node_modules` lớn hơn; cần đồng bộ version các gói. |
| **Frontend** | React 19 + TypeScript + Vite 6 + Tailwind CSS 4 + TanStack Query | React 19 hiện đại, TypeScript đảm bảo type-safe, Vite 6 hot-reload nhanh (<100 ms), Tailwind responsive tốt cho Web + Android, TanStack Query caching & đồng bộ ngoài boxes. | React 19 vẫn mới (vẫn beta trong một số channel), cần theo dõi bản sửa lỗi. |
| **Editor** | TipTap (ProseMirror) | Shortcuts Markdown (H1–H3, `- [ ]`, code block, `$$...$$` LaTeX KaTeX), tô sáng cú pháp code qua lowlight, node Image/PDF riêng cho ghi chú học tập. | Phụ thuộc trình duyệt, chưa hỗ trợ editing hoàn toàn offbox trên desktop nếu không cấu hình. |
| **Local store** | Dexie.js (IndexedDB) + hàng đợi `sync_outbox` + cache file đính kèm (<100 ms) | IndexedDB cho đọc/ghi offline tối ưu; outbox đảm bảo không mất dữ liệu khi offline → online; cache file <100 ms phục vụ tải lại hình/PDF nhanh. | Cần xử lý xung đột khi cùng ghi chú được sửa trên hai thiết bị. |
| **Mobile** | Capacitor 7 (`@capacitor/camera`, `filesystem`, `local-notifications`, `network`, `preferences`) | Xuất Android APK từ cùng codebase Web, truy cập camera/chụp bảng, lưu file cục bộ, thông báo nhắc dù mất mạng, quản lý config trên thiết bị. | Cần chuẩn hóa asset (hình, font) cho cả Web và Mobile. |
| **Backend** | Hono (Node.js 22) + Drizzle ORM + Zod + PostgreSQL 16 | Hono xây dựng API + Static SPA trong **một container duy nhất**; Drizzle ORM query building sạch; Zod validate đầu vào; PostgreSQL 16 với `mem_limit 192m` (ít tài nguyên VPS), cổng nội bộ `3300`. | Hono nhỏ gọn hơn Express, ít middlewares sẵn có, cần tự thiết kế route rõ ràng. |
| **Storage đính kèm** | Docker volume `apps_studa_uploads` mount `/data/uploads` ngoài webroot | Lưu file ảnh/PDF ngoài webroot (không bị xóa nếu webroot rebuild), volume độc lập, dễ backup hàng ngày. | Cần cấu hình volume trên VPS, không dùng cloud storage (S3) cho MVP v1. |

### 1.3 Bảng lý do chọn & Trade-offs (tóm tắt)

| Mục tiêu | Giải pháp | Lý do ngắn gọn | Trade-off chính |
|----------|-----------|----------------|-----------------|
| Offline-first nhanh, không mất dữ liệu | Dexie.js + outbox `sync_outbox` | IndexedDB local, hàng đợi sync, cache file <100 ms | Phải xử lý xung đột hai thiết bị |
| Soạn thảo học tập (Markdown, LaTeX, code, ảnh/PDF) | TipTap (ProseMirror) | Các node/extension đã có sẵn, phát triển nhanh | Kích thước bundle lớn hơn so với textarea thuần |
| APK Android từ code Web | Capacitor 7 | Một lần build → APK, truy cập hardware thiết bị | Cần duy trì asset cho hai nền tảng |
| API + SPA trong 1 container | Hono (Node.js 22) | Tiết kiệm RAM, cổng nội bộ 3300, mem_limit 192m | Ít tooling so với Express |
| Lưu đính kèm an toàn | Docker volume `apps_studa_uploads` | Ngoài webroot, dễ backup, không bị xóa tự động | Không dùng cloud (S3) ở v1 |
| Base dữ liệu đơn vị | PostgreSQL 16 + Drizzle | Dữ liệu quan hệ mạnh, migration rõ ràng | Cần thiết kế schema thủ công cho v1.0 |

---

## 2. Kiến trúc tổng thể & Luồng Đồng bộ Offline-First

### 2.1 Sơ đồ luồng dữ liệu (Mermaid flowchart LR)

```mermaid
flowchart LR
    subgraph Client["Thiết bị người dùng"]
        W[Web / Android Capacitor<br/>Dexie.js IndexedDB + outbox]
    end
    subgraph Edge["Reverse Proxy & Ingress"]
        C[Caddy HTTPS<br/>studa.<domain>:443<br/>reverse_proxy]
    end
    subgraph Server["Backend + Static SPA (1 container)"]
        S[studa-web:3300<br/>Hono API + Static SPA<br/>mem_limit 192m]
    end
    subgraph Data["Dữ liệu & lưu trữ (VPS)"]
        P[infra-postgres<br/>studa_db]
        V[Volume apps_studa_uploads<br/>mount /data/uploads<br/>ngoài webroot]
    end

    W <-->|HTTPS (Web) / API (Android)| C
    C <-->|HTTP nội bộ| S
    S <-->|SQL (Drizzle)| P
    S <-->|FILE READ/WRITE| V
```

**Giải thích sơ đồ:**

- **Web / Android** hoạt động offline nhờ Dexie.js (IndexedDB); mọi thao tác tạo/sửa/xóa được đẩy vào hàng đợi `sync_outbox`.
- Khi có mạng, thiết bị gọi **Caddy HTTPS** (`studa.<domain>:443`) → **studa-web:3300** (Hono API + Static SPA trong container duy nhất).
- Backend ghi vào **PostgreSQL 16** (`infra-postgres`, `studa_db`) và lưu file đính kèm vào volume `apps_studa_uploads` tại `/data/uploads` (ngoài webroot).

### 2.2 Sơ đồ Luồng Đồng bộ Offline-First (Mermaid sequenceDiagram)

```mermaid
sequenceDiagram
    participant U as Người dùng (thiết bị offline)
    participant D as Dexie.js (IndexedDB local + sync_outbox)
    participant A as Caddy HTTPS<br/>studa.<domain>:443
    participant S as Hono API<br/>studa-web:3300
    participant P as infra-postgres<br/>studa_db

    Note over U,D: Người dùng soạn/ghi chú khi MẤT MẠNG<br/>Auto-save → Dexie + hàng đợi sync_outbox

    U->>D: Tạo ghi chú, gõ nội dung, chụp ảnh<br/>(lưu cục bộ, UI hiển thị "Offline · chờ đồng bộ")
    U->>A: Có mạng → mở app / nhấn "Đồng bộ ngay"
    A->>S: POST /api/v1/sync/push<br/>đẩy hàng đợi sync_outbox

    Note over S: Kiểm tra version (updated_at)
    alt Bản trên server mới hơn (xung đột)
        S->>S: Giữ bản có updated_at mới hơn làm bản chính
        S->>S: Tạo bản sao "[Xung đột] <Tiêu đề> — <Thiết bị / Thời gian>"
        S->>S: Đánh dấu is_conflict_copy = true trên bản sao
        S-->>A: Trả về warning xung đột (không mất dữ liệu)
        A-->>U: Hiển thị cảnh báo, người dùng đối chiếu & giữ phần cần thiết
    else Không xung đột
        S->>P: INSERT/UPDATE vào studa_db<br/>file → volume apps_studa_uploads
        S-->>A: 200 OK, đồng bộ thành công
    end

    U->>A: GET /api/v1/sync/pull?cursor=<ISO>&limit=200
    A->>S: Kéo thay đổi mới từ server
    S->>P: Truy vấn bản ghi thay đổi sau cursor
    S-->>A: Trả về danh sách thay đổi (limit=200)
    A-->>U: Áp dụng vào Dexie local, hiển thị "Đã đồng bộ"
```

**Quy tắc xử lý xung đột (theo PRD §5.2):**

1. Thiết bị đồng bộ sau phát hiện phiên bản trên server mới hơn bản gốc của nó.
2. **Không** ghi đè im lặng làm mất dữ liệu.
3. Giữ bản có `updated_at` mới hơn làm Ghi chú chính.
4. Tự động tạo bản sao `"[Xung đột] <Tiêu đề> — <Thiết bị / Thời gian>"` chứa phiên bản còn lại, gán `is_conflict_copy = true`.
5. Người dùng mở đối chiếu, giữ phần cần thiết rồi xóa bản sao xung đột.

---

## 3. Mô hình dữ liệu PostgreSQL & Dexie Mirror

### 3.1 Sơ đồ ER (Mermaid erDiagram)

```mermaid
erDiagram
    OWNER_ACCOUNT ||--o{ AUTH_SESSION : has
    OWNER_ACCOUNT ||--o{ SEMESTER : owns
    SEMESTER ||--o{ SUBJECT : contains
    SUBJECT ||--o{ CHAPTER : contains
    CHAPTER ||--o{ NOTE : contains
    NOTE ||--o{ NOTE_TAG : tagged
    TAG ||--o{ NOTE_TAG : tagged
    NOTE ||--o{ ATTACHMENT : attaches
    NOTE ||--o{ REMINDER : reminds

    OWNER_ACCOUNT {
        uuid id PK
        varchar email UK
        varchar password_hash
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
    }

    AUTH_SESSION {
        uuid id PK
        uuid user_id FK
        varchar token_hash
        timestamp expires_at
        timestamp last_used
    }

    SEMESTER {
        uuid id PK
        varchar title
        date start_date
        date end_date
        boolean current
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
    }

    SUBJECT {
        uuid id PK
        varchar code
        varchar color
        varchar title
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
    }

    CHAPTER {
        uuid id PK
        uuid subject_id FK
        integer order_index
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
    }

    NOTE {
        uuid id PK
        uuid chapter_id FK
        uuid subject_id FK
        jsonb content_json
        text content_text
        boolean is_pinned
        boolean is_conflict_copy
        uuid conflict_source_id
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
        int version
    }

    TAG {
        uuid id PK
        varchar name
    }

    NOTE_TAG {
        uuid note_id FK
        uuid tag_id FK
    }

    ATTACHMENT {
        uuid id PK
        uuid note_id FK
        varchar kind        -- image | pdf
        varchar mime_type
        bigint size_bytes
        varchar storage_key -- UUID ngoài webroot
        varchar sha256
        uuid uploaded_by FK
        timestamp uploaded_at
        timestamp deleted_at
    }

    REMINDER {
        uuid id PK
        uuid note_id FK
        varchar kind        -- deadline | review
        varchar priority    -- low | medium | high
        timestamp due_at
        int notify_before_minutes
        boolean is_completed
        timestamp created_at
        timestamp updated_at
    }
```

### 3.2 Bảng đặc tả chi tiết các bảng

| Bảng | Cột quan trọng | Mô tả |
|------|-----------------|-------|
| `owner_account` | `id UUID PK`, `email UK`, `password_hash`, `created_at`, `updated_at`, `deleted_at` | Tài khoản chủ sở hữu duy nhất. `id` sinh UUIDv7 (hoặc v4). |
| `auth_sessions` | `id UUID PK`, `user_id FK`, `token_hash`, `expires_at`, `last_used` | Phiên đăng nhập; `token_hash` dùng Argon2id (không lưu plaintext). |
| `semesters` | `id UUID PK`, `title`, `start_date`, `end_date`, `current`, `created_at`, `updated_at`, `deleted_at` | Học kỳ; `deleted_at` để đưa vào Thùng rác (30 ngày). |
| `subjects` | `id UUID PK`, `code`, `color`, `title`, `created_at`, `updated_at`, `deleted_at` | Môn học trong một học kỳ. |
| `chapters` | `id UUID PK`, `subject_id FK`, `order_index`, `created_at`, `updated_at`, `deleted_at` | Chương / buổi học. |
| `notes` | `id UUID PK`, `chapter_id FK`, `subject_id FK`, `content_json JSONB`, `content_text TEXT`, `is_pinned`, `is_conflict_copy`, `conflict_source_id`, `created_at`, `updated_at`, `deleted_at`, `version INT` | Ghi chú; `content_json` JSONB để lưu định dạng editor, `content_text` TEXT fallback cho tìm kiếm. |
| `tags` | `id UUID PK`, `name` | Tag ghi chú. |
| `note_tags` | `note_id FK`, `tag_id FK` | Bảng trung gian nhiều-nhiều. |
| `attachments` | `id UUID PK`, `note_id FK`, `kind (image\|pdf)`, `mime_type`, `size_bytes`, `storage_key`, `sha256`, `uploaded_by FK`, `uploaded_at`, `deleted_at` | Đính kèm ảnh/PDF; `storage_key` là UUID ngoài webroot. |
| `reminders` | `id UUID PK`, `note_id FK`, `kind (deadline\|review)`, `priority`, `due_at`, `notify_before_minutes`, `is_completed`, `created_at`, `updated_at` | Nhắc deadline/Ôn tập. |

#### Quy ước chung toàn bảng

- **Khóa chính:** `id UUID PK`. Sinh client-side bằng **UUIDv7** (khuyến khích) hoặc **UUIDv4**.
- **Thời gian:** `created_at`, `updated_at` (`timestamptz`), `deleted_at` (`timestamptz`, nullable). `deleted_at` dùng để đưa vào **Thùng rác 30 ngày**, sau đó mới xóa vĩnh viễn (soft-delete).
- **Bản 주도:** `version INT DEFAULT 1` dùng cho kiểm tra optimistic concurrency khi đồng bộ.
- **Dữ liệu editor:** `content_json JSONB` lưu cấu trúc TipTap/ProseMirror; `content_text TEXT` dùng để tìm kiếm toàn văn nhanh.

### 3.3 Index quan trọng

| Index | Cột | Lý do |
|-------|-----|-------|
| `idx_notes_subject` | `notes(subject_id)` | Truy vấn ghi chú theo môn học nhanh. |
| `idx_notes_chapter` | `notes(chapter_id)` | Truy vấn ghi chú theo chương nhanh. |
| `idx_notes_content` | `notes USING GIN (content_text)` | Tìm kiếm toàn văn offline trên nội dung ghi chú. |
| `idx_notes_pinned` | `notes(is_pinned)` | Lọc ghi chú đã ghim lên đầu danh sách. |
| `idx_auth_session_user` | `auth_sessions(user_id, expires_at)` | Tra cứu phiên và dọn hết hạn (TTL). |
| `idx_semester_range` | `semesters(start_date, end_date)` | Truy vấn học kỳ theo khoảng thời gian. |
| `idx_attachment_storage` | `attachments(storage_key)` | Tìm file đính kèm theo khóa lưu trữ. |
| `idx_reminder_due` | `reminders(due_at)` | Lọc nhắc việc sắp tới / quá hạn. |

### 3.4 Chiến lược migration Expand & Contract (Drizzle ORM)

**Expand (thêm mới, không xóa cột cũ):**

1. Thêm `version INT DEFAULT 1` vào bảng `notes`.
2. Thêm `is_conflict_copy BOOLEAN DEFAULT FALSE` và `conflict_source_id UUID`.
3. Tạo bảng trung gian `note_tags` (nhiều-nhiều giữa `notes` và `tags`).
4. Tạo bảng `attachments` và `reminders`.

**Contract (xóa cột cũ sau khi đã di chuyển dữ liệu):**

- Giai đoạn 2: tách `notes` ra `base_notes` (chứa `content_json`, `content_text`) và `conflict_notes` (chứa `is_conflict_copy`, `conflict_source_id`, `version` mới). Sau khi migration dữ liệu sang `base_notes`, cột `content_json` có thể được loại bỏ khỏi `notes` nếu cần.

**Ví dụ migration Drizzle:**

```sql
-- Giai đoạn 1: Expand
ALTER TABLE notes ADD COLUMN IF NOT EXISTS version INT DEFAULT 1;
ALTER TABLE notes ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN DEFAULT FALSE;
ALTER TABLE notes ADD COLUMN IF NOT EXISTS is_conflict_copy BOOLEAN DEFAULT FALSE;
ALTER TABLE notes ADD COLUMN IF NOT EXISTS conflict_source_id UUID;

CREATE INDEX IF NOT EXISTS idx_notes_content ON notes USING GIN (content_text);
CREATE INDEX IF NOT EXISTS idx_notes_subject ON notes (subject_id);
CREATE INDEX IF NOT EXISTS idx_notes_chapter ON notes (chapter_id);

-- Giai đoạn 2: Contract (sau khi đã di chuyển dữ liệu sang base_notes)
-- ALTER TABLE notes DROP COLUMN IF EXISTS content_json;
```

---

## 4. Hợp đồng API `/api/v1/*`

### 4.1 Danh sách endpoint

| Phương thức | Đường dẫn | Mô tả | Xác thực | Trả về |
|-------------|-----------|-------|----------|--------|
| `GET` | `/api/v1/health` | Kiểm tra sức khỏe (public, dùng cho docker-rollout) | Không | `{ status: "ok", timestamp }` |
| `POST` | `/api/v1/auth/login` | Đăng nhập chủ sở hữu | HttpOnly Secure SameSite=Lax cookie (Web) / Bearer token (Android) | `{ token, user_id, expires_at }` |
| `POST` | `/api/v1/auth/logout` | Đăng xuất | — | `{ token_hash }` |
| `GET` | `/api/v1/auth/me` | Thông tin người dùng hiện tại | — | `{ user_id, email, role }` |
| `POST` | `/api/v1/sync/push` | Đẩy thay đổi cục bộ lên server | HttpOnly cookie / Bearer token | `{ pushed: true, version }` |
| `GET` | `/api/v1/sync/pull?cursor=<ISO>&limit=200` | Kéo thay đổi từ server | HttpOnly cookie / Bearer token | Danh sách thay đổi |
| `POST` | `/api/v1/attachments` | Tải lên file đính kèm | — | `{ id, storage_key, sha256 }` |
| `GET` | `/api/v1/attachments/:id/file` | Lấy nội dung file | — | binary file |
| `DELETE` | `/api/v1/attachments/:id` | Xóa đính kèm | — | `{ deleted_at }` |

### 4.2 Định dạng lỗi chuẩn

Tất cả lỗi trả về cùng dạng:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Mô tả lỗi chi tiết",
    "requestId": "<uuid>",
    "details?": { "field": [...], "value": [...] }
  }
}
```

### 4.3 Mã HTTP

| Mã | Ý nghĩa | Trường hợp |
|----|---------|------------|
| `400` | Bad Request | Payload sai định dạng, thiếu trường bắt buộc. |
| `401` | Unauthorized | Thiếu token, token hết hạn, sai mật khẩu. |
| `404` | Not Found | Tài nguyên không tồn tại (ghi chú, attachment…). |
| `409` | Conflict | Xung đột đồng bộ (cùng ghi chú chỉnh sửa trên 2 thiết bị). |
| `413` | Payload Too Large | File đính kèm vượt quá dung lượng (ảnh >10 MB, PDF >25 MB). |
| `415` | Unsupported Media Type | Định dạng file không được phép (ví dụ SVG). |
| `500` | Internal Server Error | Lỗi hệ thống backend không xác định. |

### 4.4 Ví dụ phản hồi

**Đăng nhập thành công (Web – cookie HttpOnly Secure SameSite=Lax):**

```
POST /api/v1/auth/login
Set-Cookie: studa_session=<token>; HttpOnly; Secure; SameSite=Lax; Path=/
```

```json
{ "status": "ok", "data": { "user_id": "...", "expires_at": "..." } }
```

**Đăng nhập thành công (Android – Bearer):**

```
Authorization: Bearer <token>
```

**Đẩy đồng bộ:**

```
POST /api/v1/sync/push
Content-Type: application/json
```
```json
{ "changes": [ { "id": "note-...", "version": 3 }, { "id": "attachment-...", "kind": "pdf" } ] }
```

**Kéo đồng bộ:**

```
GET /api/v1/sync/pull?cursor=2026-12-29T08:00:00Z&limit=200
```

---

## 5. Nền tảng Bảo mật Single-User

### 5.1 Fail-closed startup

Backend khởi động **fail-closed**: nếu thiếu một trong các biến bắt buộc `DATABASE_URL`, `AUTH_SECRET`, `UPLOAD_DIR` thì tiến trình thoát ngay.

```bash
#!/bin/sh
set -e
if [ -z "${DATABASE_URL:-}" ] || [ -z "${AUTH_SECRET:-}" ] || [ -z "${UPLOAD_DIR:-}" ]; then
  echo "FAIL-CLOSED: Missing DATABASE_URL, AUTH_SECRET or UPLOAD_DIR. Exiting." >&2
  exit 1
fi
exec node dist/index.js
```

### 5.2 Xác thực & Quản lý phiên

- **Chỉ có 1 owner duy nhất**, không có endpoint `/register` công khai.
- Mật khẩu băm bằng **Argon2id** (chi phí cao, không lưu plaintext).
- **Web:** phiên lưu trong cookie `HttpOnly`, `Secure`, `SameSite=Lax`.
- **Android:** token Bearer lưu an toàn trên thiết bị (Capacitor Preferences, mã hóa nếu có thể).
- **Rate-limit brute-force login:** in-memory `Map<email, { count, reset_at }>` với TTL giới hạn (ví dụ 15 phút), không cần Redis. Khóa tạm thời sau số lần thử sai theo ngưỡng.

### 5.3 Phân quyền PostgreSQL

| Vai trò | Quyền | Mục đích |
|---------|-------|----------|
| `studa_app` | DML (INSERT/UPDATE/DELETE) trên `notes`, `subjects`, `chapters`, … | Ứng dụng runtime chỉ được thao tác dữ liệu. |
| `studa_migrate` | DDL (CREATE/RENAME/ALTER TABLE) | Chỉ dùng trong script migration, không dùng bởi API runtime. |

### 5.4 Upload hardening (đính kèm)

- **Magic bytes:** kiểm tra ký hiệu đầu file (PNG/JPG/WEBP/PDF signatures), không tin tưởng extension.
- **MIME allowlist:** chỉ cho phép `image/jpeg`, `image/png`, `image/webp`, `application/pdf`.
- **Dung lượng:** ảnh ≤ 10 MB/file; PDF ≤ 25 MB/file.
- **Cấm SVG:** chặn hoàn toàn để tránh XSS qua file vector.
- **Tên file:** sinh **UUID** (v4/v7) làm `storage_key`, lưu tại `/data/uploads/<uuid>` ngoài webroot.
- **Header bảo mật:** `X-Content-Type-Options: nosniff` trên mọi phản hồi.
- **Validation:** Zod schema kiểm tra từng trường request body; không nối chuỗi SQL (dùng prepared statements / Drizzle parameterized queries).

### 5.5 CORS chặt

Chỉ cho phép origin:

- Web: `http://localhost:3000` (dev) và `https://studa.<domain>` (prod).
- Android Capacitor: `capacitor://localhost` và `http://localhost:5173` (dev).

Tất cả origin khác bị từ chối.

---

## 6. Hạ triển khai Self-Host VPS + Docker & CI/CD

### 6.1 Mạng & Dịch vụ chung

- **Mạng Docker:** `web_net` kết nối các container web, mobile, VPS host.
- **PostgreSQL:** `infra-postgres` (image `postgres:16-alpine`), database `studa_db`, chạy nội bộ.
- **Reverse Proxy:** `infra-caddy` reverse_proxy tới `studa-web:3300` qua HTTPS (`studa.<domain>`).
- **Volume:** `apps_studa_uploads` mount `/data/uploads` ngoài webroot.
- **Container backend:** duy nhất `studa-web` (Hono API + Static SPA), `mem_limit 192m`, cổng nội bộ `3300`.
- **Không đặt `container_name`** để hỗ trợ zero-downtime `docker compose up --remove-orphans` rollout.

### 6.2 Graceful shutdown

- Lắng nghe `SIGINT` / `SIGTERM` → gọi hàm `shutdown()` → đóng kết nối PostgreSQL, flush hàng đợi sync, thoát tiến trình.

### 6.3 Healthcheck

- Endpoint công khai `GET /api/v1/health` trả về `{ status: "ok" }`.
- Docker healthcheck kiểm tra endpoint này mỗi 30 giây.

### 6.4 Script backup hàng ngày trên VPS

Thêm vào script backup hiện có:

```bash
#!/bin/sh
# daily-backup-studa.sh
pg_dump -h <postgres_host> -U studa_migrate -Fc -f /var/backups/studa/studa_db_$(date +%F).sql
docker cp -v apps_studa_uploads:/data/uploads /var/backups/studa/uploads_$(date +%F).tar
```

### 6.5 CI/CD GitHub Actions (`.github/workflows/ci.yml`)

```yaml
name: CI/CD Studa
on:
  push:
    branches: [ main ]

jobs:
  typecheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm run typecheck

  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm run lint

  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm test

  build:
    needs: [typecheck, lint, test]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm run build

  push:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - name: Push image
        run: |
          docker build -t ghcr.io/<owner>/studa:latest .
          echo "${{ secrets.GHCR_TOKEN }}" | docker login ghcr.io -u <owner> --password-stdin
          docker push ghcr.io/<owner>/studa:latest

  deploy:
    needs: push
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to VPS via SSH
        run: |
          ssh <user>@<vps-host> "
            cd /opt/studa &&
            docker compose pull studa-web &&
            docker compose up -d --remove-orphans studa-web
          "
```

---

## 7. Cấu trúc thư mục Monorepo

```
T:\Projects\app\studa/
├── client/                   # React 19 + TypeScript + Vite 6 + Tailwind CSS 4 + TipTap + TanStack Query
├── server/                   # Hono API + Static SPA (Node.js 22) + Drizzle ORM + Zod + PostgreSQL 16
├── shared/                   # Drizzle schema, Zod validators, kiểu TypeScript dùng chung
├── android/                  # Capacitor 7 sources (Android APK)
├── docs/                     # PRD, ADR, thiết kế UX, tài liệu triển khai
│   ├── 01-product-prd.md
│   └── 02-system-architecture.md
├── .github/workflows/        # CI/CD (typecheck → lint → test → build → push ghcr.io/<owner>/studa → deploy)
├── Dockerfile                # Build container web (Hono + Static SPA)
├── docker-compose.dev.yml    # Stack phát triển (db, proxy, volumes)
├── .env.example              # Mẫu biến môi trường (DATABASE_URL, AUTH_SECRET, UPLOAD_DIR, <domain>, <vps-host>)
└── package.json              # npm workspaces (client/, server/, shared/, docs/)
```

---