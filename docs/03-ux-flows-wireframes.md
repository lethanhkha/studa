# 03 — Luồng Người dùng & Wireframes: **Studa**

> **Phiên bản tài liệu:** v1.0 (Gate 3 — Chờ duyệt)  
> **Tài liệu liên quan:** [01-product-prd.md](./01-product-prd.md) · [02-system-architecture.md](./02-system-architecture.md) · [DESIGN.md](./DESIGN.md)  
> **Ngày lập:** 29/12/2026

---

## 1. Kiến trúc Thông tin & Sơ đồ Màn hình (Information Architecture)

```mermaid
flowchart TD
    Auth["Đăng nhập (Owner duy nhất)"] --> WS["Workspace Ghi chú<br/>(Học kỳ → Môn → Chương → Ghi chú → Editor)"]
    WS --> Search["Tìm nhanh (Ctrl+K / Tab Tìm kiếm)<br/>Toàn văn Offline"]
    WS --> Deadlines["Deadline & Ôn tập<br/>(Theo môn + Thông báo nhắc)"]
    WS --> Trash["Thùng rác (30 ngày)<br/>Khôi phục / Xóa vĩnh viễn"]
    WS --> Settings["Cài đặt<br/>(Đồng bộ, Light/Dark, Đăng xuất)"]
    WS --> Conflict["Xem & Xử lý Bản sao [Xung đột]"]
    WS --> Preview["Xem trước Ảnh bảng / PDF"]
```

### Quy tắc điều hướng theo thiết bị (Responsive Breakpoints)
- **Desktop (`≥ 1200px`):** Bố cục **3 cột cố định** (Sidebar `240px` · Danh sách ghi chú `300px` · Editor mở rộng `1fr` với cột đọc tối đa `72ch`).
- **Tablet (`768px – 1199px`):** Bố cục **2 cột** (Sidebar thu gọn thành drawer · Danh sách ghi chú · Editor).
- **Android Mobile (`< 768px`):** Bố cục **1 cột toàn màn hình** + **Bottom Navigation 4 tab** (`Môn học` · `Ghi chú` · `Deadline` · `Tìm kiếm`) + nút **FAB (+)** tạo nhanh ghi chú hoặc chụp ảnh bảng.

---

## 2. Wireframe Bố cục Chính

### 2.1. Desktop Web Workspace (3 cột)

```text
+-----------------------+---------------------------+----------------------------------------------+
| Studa                 | [ Tìm nhanh (Ctrl+K)    ] | CTDL & GT / Chương 2: Cây nhị phân   [Ghim]  |
| [ HK1 2026-2027  v ]  +---------------------------+----------------------------------------------+
|                       | ĐÃ GHIM                   |                                              |
| MÔN HỌC            +  | > [•] Ôn tập Cây AVL &    |  Ôn tập Cây AVL & Red-Black                  |
| v [•] CTDL & GT       |       Red-Black           |  #avl  #thi-giua-ky     Đã lưu offline 14:20 |
|   • Ch.1 Độ phức tạp  |       Ảnh · PDF • 14:20   |                                              |
|   • Ch.2 Cây nhị phân +---------------------------+  [x] Hiểu phép xoay LL, RR, LR, RL           |
| > [•] Xác suất TK     | GẦN ĐÂY                   |  [ ] Cài đặt hàm cân bằng sau khi xóa        |
| > [•] Mạng máy tính   |   [•] Cài đặt BST         |                                              |
|                       |       12/10               |  +----------------------------------------+  |
| [Deadline & Ôn tập 2] |   [•] Xác suất Bayes      |  |  h <= 1.44 log2(n + 2) - 0.328         |  |
| [Thùng rác]           |       PDF • Hôm qua       |  +----------------------------------------+  |
| [Cài đặt]             |   [•] Mô hình OSI/TCP     |  +----------------------------------------+  |
|                       |       Ảnh • 09/10         |  | // TypeScript code block (dark)        |  |
+-----------------------+                           |  +----------------------------------------+  |
| • Đã đồng bộ • Offline|                      [+]  |  [Ảnh bảng - Tuần 4]  [Slide_Chuong2.pdf]   |
+-----------------------+---------------------------+----------------------------------------------+
```

### 2.2. Android Mobile App (Tab Ghi chú)

```text
+-----------------------------------+
| Studa    [Offline • 2 chờ]   [Q]  |
+-----------------------------------+
| (Tất cả) [CTDL&GT] [Xác suất] >   |
+-----------------------------------+
| [Đã ghim]                         |
| • CTDL & GT • Ch.2 Cây nhị phân   |
| Ôn tập Cây AVL & Red-Black        |
| Hiểu rõ phép xoay đơn (LL, RR)... |
| [Ảnh bảng] [PDF]    Hôm nay 14:20 |
+-----------------------------------+
| • Xác suất • Ch.3 Biến ngẫu nhiên |
| Xác suất có điều kiện & Bayes     |
| Công thức xác suất đầy đủ...      |
| [PDF]                     Hôm qua |
+-----------------------------------+
|                              (+)  |
+-----------------------------------+
| Môn học | Ghi chú | Deadline | Tìm|
+-----------------------------------+
```

---

## 3. Các Luồng Thao tác Trọng yếu (Core User Flows)

### 3.1. Tạo ghi chú & Chụp bảng khi mất mạng (Android / Web)
1. Bấm **FAB (+)** → chọn **Ghi chú mới** hoặc **Chụp ảnh bảng** (tự gắn vào môn/chương đang xem hoặc chọn nhanh).
2. Nhập tiêu đề, nội dung (Markdown shortcuts, checklist, code block, LaTeX `KaTeX`).
3. Hệ thống kiểm tra file đính kèm tại thiết bị (`JPG/PNG/WEBP ≤ 10 MB`, `PDF ≤ 25 MB`):
   - Hợp lệ → lưu cache cục bộ + nhúng vào ghi chú ngay.
   - Không hợp lệ → báo rõ lý do & giới hạn, giữ nguyên nội dung đang gõ.
4. Auto-save tức thì vào Dexie (`sync_outbox`); pill đổi thành `Offline • N chờ sync`.
5. Khi có mạng → tự đẩy & kéo đồng bộ, chuyển về `Đã đồng bộ`.

### 3.2. Xử lý bản sao Xung đột (`[Xung đột]`)
1. Khi thiết bị đồng bộ phát hiện ghi chú bị sửa đồng thời trên cả Web và Android, server giữ bản mới hơn và tạo bản sao `[Xung đột] <Tiêu đề>` (`is_conflict_copy = true`).
2. Trên đầu trình soạn thảo xuất hiện **banner màu hổ phách** (`--status-warning`): *"Phát hiện xung đột đồng bộ — Bản còn lại đã được giữ an toàn thành bản sao riêng."*
3. Người dùng bấm **Mở bản sao đối chiếu** → chép phần cần giữ → bấm **Đánh dấu đã xử lý / Chuyển bản sao vào Thùng rác**.

### 3.3. Tìm nhanh toàn văn Offline (`Ctrl/Cmd + K` trên Web / Tab Tìm kiếm trên Mobile)
1. Bấm `Ctrl/Cmd + K` (hoặc tab `Tìm kiếm`) → con trỏ tự focus ô nhập.
2. Gõ từ khóa → lọc tức thì trên dữ liệu cục bộ (< 100ms) theo tiêu đề, `content_text`, tên môn và tag.
3. Chọn nhanh chip lọc (`Chỉ đã ghim`, `Có PDF`, `Có ảnh`) → Enter/tap mở thẳng ghi chú với từ khóa nổi bật.

### 3.4. Thêm & Hoàn thành Deadline / Lịch ôn tập theo môn
1. Vào tab/mục **Deadline & Ôn tập** → xem 4 nhóm: `Quá hạn` · `Hôm nay` · `Sắp tới (7 ngày)` · `Đã xong`.
2. Bấm **+ Nhắc việc mới** → nhập tiêu đề, chọn môn học, loại (`Deadline` / `Ôn tập`), mức ưu tiên, hạn chót, thời điểm nhắc trước, tùy chọn gắn link 1 ghi chú ôn tập.
3. Trên Android, tự động đăng ký thông báo cục bộ (`@capacitor/local-notifications`) để nhắc đúng giờ kể cả khi mất mạng.

---

## 4. Ma trận 4 Trạng thái UI Bắt buộc

Mọi màn hình chính đều phải triển khai đầy đủ 4 trạng thái sau:

| Màn hình | `Loading` (Skeleton) | `Empty` (Hướng dẫn hành động) | `Error` (Rõ cách khắc phục) | `Populated` (Dữ liệu thật) |
|---|---|---|---|---|
| **Cây Môn học** | 4 thanh skeleton ngang mô phỏng tên môn/chương. | *"Chưa có môn học nào trong học kỳ này"* + nút **+ Thêm môn học**. | Thông báo lỗi đọc dữ liệu cục bộ + nút **Thử lại**. | Học kỳ hiện tại, chấm màu môn, chương mở/đóng gọn gàng. |
| **Danh sách Ghi chú** | 5 card skeleton đúng chiều cao dòng tiêu đề + preview. | *"Chương này chưa có ghi chú"* + nút **+ Tạo ghi chú đầu tiên**. | Báo lỗi tải danh sách + giữ thanh điều hướng hoạt động. | Ghi chú đã ghim trên đầu, tag/badge đính kèm & timestamp. |
| **Editor** | Khung tiêu đề + 4 dòng nội dung skeleton. | Khi chưa chọn ghi chú: biểu tượng nhẹ + *"Chọn một ghi chú hoặc nhấn `Ctrl+N` để bắt đầu"*. | Banner rõ lỗi (ví dụ hết phiên `401` hoặc file vượt `25 MB`), **không bao giờ mất chữ đang gõ**. | Tiêu đề `H1`, checklist, code block tối, LaTeX `KaTeX`, ảnh bảng, chip PDF. |
| **Deadline & Ôn tập** | 4 dòng checklist skeleton. | *"Bạn đang trống lịch hạn! Thêm deadline hoặc lịch ôn để không quên bài"* + nút **+ Thêm nhắc việc**. | Báo lỗi đặt thông báo cục bộ (ví dụ Android chưa cấp quyền notification) + nút mở cài đặt quyền. | Nhóm `Quá hạn` (đỏ), `Hôm nay` (hổ phách), `Sắp tới`, `Đã xong`. |
| **Tìm kiếm** | Danh sách 3 dòng skeleton ngắn (chỉ hiện nếu dữ liệu rất lớn). | Trước khi gõ: hiện ghi chú mở gần đây. Không khớp: *"Không tìm thấy kết quả cho '<từ khóa>'"* + gợi ý xóa bộ lọc. | Báo lỗi chỉ mục cục bộ + nút **Tải lại chỉ mục**. | Kết quả tức thì có làm nổi bật từ khóa, môn học, chương. |
| **Thùng rác (30 ngày)** | 3 dòng skeleton. | *"Thùng rác đang trống. Các mục đã xóa được giữ an toàn 30 ngày."* | Báo lỗi khôi phục/xóa vĩnh viễn + nút **Thử lại**. | Danh sách mục đã xóa kèm số ngày còn lại trước khi xóa hẳn, nút **Khôi phục** / **Xóa vĩnh viễn**. |
