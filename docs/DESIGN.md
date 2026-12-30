# DESIGN.md — **Studa: Skyward Paper Studio** (v2.0)

> **Phong cách:** *Skyward Paper Studio* — Sổ tay học thuật cá nhân năng động, ấm áp, kết hợp vật thể **Origami 3D** sống động (khinh khí cầu, máy bay giấy bay lượn & đậu góc thẻ, góc giấy gập `dog-ear`, pháo ngôi sao ăn mừng deadline).  
> **Nguyên tắc cân bằng:** Vùng soạn thảo TipTap/LaTeX/Code luôn giữ nền sạch, tương phản cao và không có hiệu ứng bay lượn gây xao nhãng; có nút gạt **Chế độ Tập trung** (`data-focus-mode="true"`) để tắt sạch chuyển động 3D khi cần ôn thi.

---

## 1. Bảng màu Semantic Tokens (`client/src/styles/tokens.css`)

| Token | Light (*Nắng Sớm Sổ Tay*) | Dark (*Hoàng Hôn Đèn Bàn*) | Vai trò |
|---|---|---|---|
| `--bg-canvas` | `#FFFBF2` | `#121526` | Nền sổ tay chấm bi (24px dot-grid) |
| `--bg-surface` | `#FFFFFF` | `#1A1F36` | Thẻ ghi chú, trình soạn thảo, modal |
| `--bg-elevated` | `#FFF4E0` | `#232A47` | Chip, khối toán LaTeX, vùng nhấn nhẹ |
| `--border-subtle` | `#EDE2CE` | `#2D3659` | Viền mảnh ấm |
| `--text-primary` | `#1A2138` | `#F5F7FF` | Chữ chính (độ tương phản ≥ 4.5:1) |
| `--text-secondary` | `#4A5578` | `#B4BEDB` | Chữ phụ |
| `--accent-primary` | `#2563EB` | `#38BDF8` | Sky Blue / Sky Neon |
| `--coral-punch` | `#FF6B4A` | `#FF7E62` | Máy bay giấy đồng hành, ghim nổi bật |
| `--sunbeam` | `#FACC15` | `#FDE047` | Góc giấy gập `dog-ear`, sọc khinh khí cầu |
| `--status-success` | `#10B981` | `#34D399` | Đồng bộ xong / hoàn thành |
| `--status-danger` | `#E11D48` | `#FB7185` | Quá hạn / lỗi upload |

---

## 2. Typography & Bề mặt Trình duyệt
- **Font chính:** `Be Vietnam Pro` (hỗ trợ đầy đủ dấu tiếng Việt).
- **Font code / số liệu:** `JetBrains Mono` (`tabular-nums`).
- **Browser Surfaces:** Đã tùy biến `::selection`, `caret-color`, `:focus-visible` và scrollbar mảnh theo đúng bảng màu.

---

## 3. Hệ thống Hiệu ứng 3D Origami (`client/src/features/skyward/`)
1. **`SkywardScene3D.tsx`** (lazy-load `three`, tách chunk riêng): khinh khí cầu low-poly + đàn máy bay giấy 3D bay theo quỹ đạo Lissajous có bank-angle + mây đa giác + parallax theo chuột. Tự dừng khi ẩn tab và fallback SVG khi tắt 3D / không có WebGL.
2. **`OrigamiPlaneCompanion.tsx`**: máy bay giấy 3D nhỏ đậu lên góc Môn học đang chọn & nút `+ Ghi chú mới`, khẽ rung cánh khi hover.
3. **`PaperTiltCard.tsx`**: thẻ `NoteCard` nghiêng 3D nhẹ (±4°) theo con trỏ chuột (tắt trên cảm ứng & Chế độ Tập trung).
4. **`OrigamiCelebration.tsx`**: bung 14 ngôi sao & máy bay giấy mini 3D khi tick hoàn thành deadline.
5. **Tactile Primary Button**: nút chính có gờ bóng 3D mềm và nhấn lún `2px`.
