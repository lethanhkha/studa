# Design System: **Studa — Personal Study Notes**

> **Project ID (Google Stitch):** `673052170155164839`  
> **Design System Asset:** `assets/13697163573276605430` (`Studa Academic Calm`)  
> **Màn hình đã sinh trên Stitch:**
> - Desktop Workspace: `7b5dc38c877347b7b729d2a9a9b05da1` (`Studa - Không gian học tập Desktop`, 2560×2048)
> - Android Mobile: `942ab446d94341459813043b2a0b9789` (`Studa - Ghi chú Mobile`, 780×1924)  
> **Tham chiếu pattern thực tế:** **Craft** (editor giấy sạch thoáng), **Linear** (phân lớp viền mảnh `1px`, tìm nhanh `Ctrl+K`, mật độ vừa vặn), **Things 3** (quản lý deadline & ôn tập gọn mắt).  
> **Phiên bản tài liệu:** v1.0 (Gate 3 — Chờ duyệt)

---

## 1. Visual Theme & Atmosphere

**Bản sắc: Calm Academic Paper (Giấy học thuật yên tĩnh).**  
Studa được thiết kế cho việc đọc và ghi chép kéo dài nhiều giờ trên cả laptop lẫn điện thoại Android. Không gian ưu tiên sự tập trung tối đa vào nội dung bài học (chữ tiếng Việt, công thức toán, code block, ảnh bảng, PDF) với:
- **85–90% diện tích trung tính:** nền xám giấy rất nhẹ cho thanh điều hướng, mặt giấy trắng tinh khiết cho trình soạn thảo.
- **Đúng 1 màu nhấn thương hiệu:** **Deep Academic Cobalt (`#2557A7`)** — trầm, rõ nét, độ tương phản đạt WCAG AA.
- **Phân lớp phẳng bằng viền mảnh `1px`** thay vì lạm dụng bóng đổ.
- **Sắc thái:** Tối giản, điềm tĩnh, chính xác — không màu mè trang trí gây nhiễu thị giác.

---

## 2. Color Palette & Semantic Tokens

### 2.1. Light Mode (Mặc định)

| Token | Tên mô tả | Mã Hex | Vai trò chức năng |
|---|---|---|---|
| `--bg-canvas` | Cool Paper Mist | `#F7F8FA` | Nền tổng thể, sidebar trái trên Desktop, nền vùng danh sách trên Mobile. |
| `--bg-surface` | Pure Sheet White | `#FFFFFF` | Mặt giấy trình soạn thảo, note card, hộp thoại modal, bottom nav. |
| `--bg-elevated` | Soft Stone Tint | `#F1F3F6` | Trạng thái hover, pill phụ, ô input tìm kiếm, chip chưa chọn. |
| `--border-subtle` | Crisp Hairline | `#E5E7EB` | Viền mảnh `1px` phân tách 3 cột, card ghi chú và dòng ngăn cách. |
| `--border-strong` | Graphite Rule | `#D1D5DB` | Viền khi focus/hover input và nút phụ (secondary button). |
| `--text-primary` | Ink Charcoal | `#111827` | Tiêu đề, nội dung ghi chú chính, nhãn đang active. |
| `--text-secondary` | Slate Reading | `#4B5563` | Đoạn xem trước ghi chú, mô tả phụ, tên chương. |
| `--text-muted` | Ash Meta | `#6B7280` | Dấu thời gian, dung lượng file, phím tắt `Ctrl+K`, trạng thái phụ. |
| `--accent-primary` | Deep Academic Cobalt | `#2557A7` | Nút hành động chính (CTA), tab active, FAB mobile, con trỏ focus. |
| `--accent-hover` | Oxford Cobalt | `#1D4689` | Trạng thái hover của nút/liên kết chính. |
| `--accent-soft` | Pale Cobalt Wash | `#EEF4FC` | Nền item đang chọn trong sidebar/danh sách ghi chú, badge nhấn nhẹ. |

### 2.2. Dark Mode (Dịu mắt khi học ban đêm)

| Token | Tên mô tả | Mã Hex | Vai trò chức năng |
|---|---|---|---|
| `--bg-canvas` | Midnight Slate | `#0F1115` | Nền tổng thể & sidebar. |
| `--bg-surface` | Soft Obsidian | `#161920` | Mặt trình soạn thảo, card ghi chú, bottom nav. |
| `--bg-elevated` | Raised Graphite | `#1E222B` | Hover, input, chip phụ. |
| `--border-subtle` | Deep Hairline | `#272C37` | Viền mảnh `1px` tách bố cục. |
| `--text-primary` | Soft Chalk | `#F3F4F6` | Tiêu đề & nội dung chính (không trắng gắt). |
| `--text-secondary` | Muted Fog | `#9CA3AF` | Đoạn preview & metadata. |
| `--accent-primary` | Luminous Academic Blue | `#6096F7` | Nút chính, tab active, highlight focus. |
| `--accent-soft` | Deep Cobalt Tint | `#1A2740` | Nền item đang chọn. |

### 2.3. Màu Trạng thái (chỉ dùng cho dữ liệu, cấm trang trí)

| Token | Mã Hex (Light) | Vai trò |
|---|---|---|
| `--status-success` | `#15803D` | `Đã đồng bộ`, deadline đã hoàn thành. |
| `--status-warning` | `#B45309` | `Offline • Chờ đồng bộ`, bản sao `[Xung đột]`, deadline sắp đến hạn. |
| `--status-danger` | `#B91C1C` | Deadline quá hạn, lỗi upload/sync, nút xóa vĩnh viễn. |

### 2.4. Bảng màu Phân loại Môn học (8 tông dịu mắt)

Dùng cho chấm tròn nhỏ (8px) trước tên môn học và đường viền/badge nhận diện nhẹ:
- **Cobalt:** `#2557A7`
- **Teal:** `#0F766E`
- **Emerald:** `#15803D`
- **Amber:** `#B45309`
- **Terracotta:** `#C2410C`
- **Rose:** `#BE123C`
- **Plum:** `#7E22CE`
- **Slate:** `#475569`

---

## 3. Typography Rules

- **UI & Văn bản tiếng Việt (`--font-sans`):** `Be Vietnam Pro` — thiết kế tối ưu riêng cho dấu tiếng Việt, thoáng, dễ đọc ở cỡ nhỏ lẫn tiêu đề lớn.
- **Code block & Số liệu kỹ thuật (`--font-mono`):** `JetBrains Mono` — bắt buộc dùng `tabular-nums` cho ngày giờ, số lượng ghi chú/deadline và dung lượng file.
- **Công thức toán (`--font-math`):** `KaTeX_Main` / `KaTeX_Math`.

| Cấp độ | Cỡ chữ | Độ đậm | Line-height | Tracking | Ứng dụng |
|---|---|---|---|---|---|
| `Display / Note H1` | `24px` (`1.5rem`) | `700` | `1.3` | `-0.02em` | Tiêu đề ghi chú trong Editor, tiêu đề trang. |
| `Section H2` | `18px` (`1.125rem`) | `600` | `1.35` | `-0.01em` | Heading cấp 2 trong bài học, tiêu đề nhóm Deadline. |
| `Subhead H3` | `15px` (`0.9375rem`) | `600` | `1.4` | `0` | Heading cấp 3, tiêu đề note card. |
| `Body Reading` | `15px` (`0.9375rem`) | `400` | `1.65` | `0` | Nội dung ghi chú chính (chiều rộng đọc tối đa `72ch`). |
| `UI / Control` | `13px` (`0.8125rem`) | `500` | `1.4` | `0` | Sidebar tree, nút bấm, chip lọc, breadcrumb. |
| `Micro / Meta` | `12px` (`0.75rem`) | `500` | `1.35` | `0.01em` | Timestamp, badge đính kèm, pill đồng bộ. |

---

## 4. Geometry, Spacing & Elevation

- **Thang khoảng trắng (Base 4px/8px):** `4px` · `8px` · `12px` · `16px` · `24px` · `32px`.
- **Bo góc (Border Radius):**
  - Inputs, nút bấm, chip lọc, code inline: bo góc vừa (`6px`).
  - Card ghi chú, thẻ ảnh chụp bảng, code block, panel đính kèm PDF: bo góc êm (`8px`).
  - Hộp thoại modal, command palette (`Ctrl+K`), bottom sheet mobile: bo góc rộng (`12px`).
  - Pill trạng thái đồng bộ & FAB mobile: bo tròn hoàn toàn (`9999px` hoặc `16px` cho squircle FAB).
- **Độ nổi (Elevation):**
  - Mặc định toàn ứng dụng là **phẳng** (`shadow: none`), phân tách bằng viền mảnh `1px solid var(--border-subtle)`.
  - Chỉ dùng bóng đổ rất nhẹ (`0 8px 24px rgba(17, 24, 39, 0.08)`) cho **lớp nổi tạm thời**: command palette `Ctrl+K`, menu popover, modal và FAB mobile.

---

## 5. Component Stylings

- **Buttons:**
  - *Primary:* nền `--accent-primary`, chữ trắng, bo `6px`, cao `36px` (Desktop) / `44px` (Mobile), hover chuyển `--accent-hover`.
  - *Secondary / Ghost:* nền trong suốt hoặc `--bg-surface`, viền `1px solid var(--border-subtle)`, chữ `--text-primary`, hover nền `--bg-elevated`.
  - *Danger:* chỉ dùng cho xác nhận xóa vĩnh viễn trong Thùng rác.
- **Inputs & Search Trigger:** nền `--bg-surface` hoặc `--bg-elevated`, viền mảnh `1px solid var(--border-subtle)`, khi focus đổi viền `--accent-primary` + ring mềm `2px var(--accent-soft)`.
- **Cây Môn học (Sidebar Tree):** mỗi môn có chấm màu `8px` bên trái; trạng thái đang chọn dùng nền `--accent-soft` và chữ `--accent-primary` đậm `600`.
- **Note Card (Danh sách & Mobile):** mặt `--bg-surface`, viền `1px solid var(--border-subtle)`, đệm `12px 16px`, hiển thị gọn: chấm màu môn + tên chương, tiêu đề `H3`, 1 dòng preview, badge đính kèm (`Ảnh bảng`, `PDF`) và timestamp `tabular-nums`.
- **Editor Blocks:**
  - *Code Block:* nền tối cố định `#181C24` dịu mắt ở cả Light/Dark mode, font `JetBrains Mono`, có nút sao chép góc phải và nhãn ngôn ngữ nhỏ.
  - *LaTeX Math (`KaTeX`):* khối công thức căn giữa nhẹ với nền `--bg-elevated`, hỗ trợ cuộn ngang trên mobile để không vỡ layout.
  - *Ảnh chụp bảng & PDF Chip:* ảnh hiển thị bo `8px` kèm chú thích dưới chân; file PDF là chip ngang gọn gồm icon file, tên file, dung lượng `tabular-nums` và nút xem trước.
- **Sync Status Pill:** luôn hiển thị rõ ở đáy sidebar (Desktop) và góc trên (Mobile) — 4 biến thể màu trung tính/xanh/hổ phách/đỏ đúng ngữ nghĩa.
- **Bottom Navigation (Android Mobile):** 4 tab cố định (`Môn học`, `Ghi chú`, `Deadline`, `Tìm kiếm`), vùng chạm tối thiểu `44×44px`, viền trên `1px solid var(--border-subtle)`.

---

## 6. Anti-AI-Slop Guardrails (Danh sách CẤM)

1. **Cấm** gradient tím-xanh mặc định, hiệu ứng neon hoặc glassmorphism mờ nhòe tràn lan.
2. **Cấm** dùng **emoji** thay cho icon UI chính — toàn bộ icon dùng bộ **Lucide** nét mảnh đồng nhất (`strokeWidth: 1.5`).
3. **Cấm** bố cục card lồng trong card nhiều lớp vô nghĩa hoặc 3-card hero trang trí thừa.
4. **Cấm** hardcode mã màu hex hay khoảng trắng ngoài các CSS custom properties / token đã khóa ở mục 2–4.
5. **Cấm** dữ liệu mẫu vô nghĩa (`Lorem ipsum`) — mọi trạng thái populated khi kiểm thử dùng dữ liệu học tập tiếng Việt sát thực tế.
