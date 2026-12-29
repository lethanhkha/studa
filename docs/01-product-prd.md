# 01 — Đặc tả Sản phẩm (PRD): **Studa**

> **Tên ứng dụng:** Studa  
> **Phiên bản tài liệu:** v1.0 (Gate 1 — Chờ duyệt)  
> **Đối tượng sử dụng:** Cá nhân duy nhất (Single-user personal app)  
> **Nền tảng:** Web + App Android (Capacitor APK)  
> **Ngày lập:** 29/12/2026

---

## 1. Tổng quan & Bài toán

### 1.1. Bài toán cần giải quyết
Khi học nhiều môn cùng lúc qua từng học kỳ, ghi chú thường bị phân tán giữa vở giấy, ảnh chụp bảng trên điện thoại, file PDF slide rải rác và các ứng dụng ghi chú chung thiếu tổ chức theo môn học. Khi ôn thi hoặc làm bài tập, người dùng tốn thời gian tìm lại đúng buổi học, công thức toán, đoạn code hoặc hạn nộp bài.

### 1.2. Giá trị cốt lõi của Studa
**Studa** là không gian ghi chú học tập cá nhân gọn gàng, tập trung đúng một mục tiêu: **ghi chú nhanh theo cấu trúc học tập, tìm lại tức thì và dùng mượt mọi lúc kể cả khi mất mạng**.

### 1.3. Bối cảnh sử dụng chính
- **Trên Laptop (Web):** Soạn thảo ghi chú đầy đủ sau buổi học, gõ code block/công thức toán LaTeX, đính kèm PDF tài liệu, tổng hợp bài và quản lý deadline ôn tập.
- **Trên Điện thoại Android (APK qua Capacitor):** Xem lại bài giảng ngay cả khi giảng đường yếu sóng/mất mạng, ghi chú nhanh ý chính, chụp ảnh bảng đính kèm thẳng vào buổi học, nhận thông báo nhắc ôn tập và deadline.

### 1.4. Định hướng triển khai & thiết kế đã chốt
- **Hạ tầng:** Tự host (**Self-host VPS + Docker**), dữ liệu thuộc toàn quyền sở hữu cá nhân.
- **Quy trình thiết kế (Pha 3):** Đi theo luồng nhanh gọn **Mobbin → Google Stitch → `docs/DESIGN.md`** (không cần Figma).

---

## 2. Chân dung Người dùng & Quyền hạn

| Thuộc tính | Mô tả |
|---|---|
| **Vai trò duy nhất** | `Owner` (chủ sở hữu cá nhân duy nhất). Không có đăng ký công khai, không chia sẻ nhóm hay multi-tenant. |
| **Quyền hạn** | Toàn quyền tạo, đọc, sửa, ghim, lưu trữ, xóa mềm và khôi phục mọi dữ liệu học tập trên cả Web và Android. |
| **Bảo mật** | Vẫn áp dụng nguyên tắc **fail-closed**: bắt buộc đăng nhập bằng 1 tài khoản chủ được cấu hình riêng, kiểm tra dữ liệu đầu vào chặt chẽ, mã hóa kết nối HTTPS, không lưu cứng mật khẩu/token trong mã nguồn. |
| **Pháp lý & Dữ liệu** | Vì ứng dụng chỉ phục vụ cá nhân (không thu thập dữ liệu công chúng hay bên thứ ba), miễn trừ các thủ tục SaaS công cộng (`/privacy` công khai, consent marketing, DPIA/CTIA/DPO). Tuy nhiên vẫn duy trì kỷ luật bảo vệ dữ liệu cá nhân và sao lưu định kỳ. |

---

## 3. Phạm vi Sản phẩm (MVP v1 vs Backlog)

| Hạng mục | In-Scope (MVP v1) | Out-of-Scope (Backlog v1.1+) |
|---|---|---|
| **Tổ chức học tập** | Phân cấp `Học kỳ → Môn học → Chương/Buổi học → Ghi chú`, mã màu môn học, **Tag** và **Ghim (Pin)** ghi chú quan trọng, lưu trữ học kỳ cũ. | Chia sẻ ghi chú công khai, cộng tác nhiều người, phân quyền nhóm. |
| **Trình soạn thảo** | Markdown/Rich-text linh hoạt: tiêu đề (`H1–H3`), in đậm/nghiêng/gạch chân, checklist, trích dẫn, bảng cơ bản, code block có tô sáng cú pháp, công thức toán **LaTeX (`KaTeX`)**, chèn ảnh chụp bảng, đính kèm **PDF**. | Vẽ tay tự do trên canvas (stylus drawing), ghi âm bài giảng chuyển văn bản (STT). |
| **Nền tảng & Đồng bộ** | **Offline-first** (đọc/viết/tìm kiếm 100% khi không có mạng) + **Tự đồng bộ Cloud 2 chiều** giữa Web và App Android (Capacitor APK). | Ứng dụng Desktop riêng (Electron/Tauri) hoặc iOS native. |
| **Nhắc việc & Ôn tập** | **Lịch nhắc ôn tập & Deadline bài tập theo môn** (tiêu đề, môn học, hạn chót, mức ưu tiên, trạng thái hoàn thành, thông báo nhắc cục bộ trên Android và thông báo trên Web). | Flashcard / Spaced Repetition (SRS) nâng cao, đồng bộ hai chiều Google Calendar. |
| **Tìm kiếm & Điều hướng** | **Tìm kiếm nhanh toàn văn offline** theo tiêu đề, nội dung ghi chú, môn học và tag; lọc theo học kỳ/môn/đã ghim; phím tắt mở nhanh `Ctrl/Cmd + K` trên Web. | Tìm kiếm ngữ nghĩa bằng AI (RAG/embedding), OCR chữ viết tay trên ảnh chụp bảng. |
| **Tài liệu & AI** | Thùng rác mềm (khôi phục trong 30 ngày). | AI tóm tắt ghi chú, xuất toàn bộ sang Markdown / Backup JSON tự động (sẽ thiết kế schema mở sẵn để làm ở v1.1). |

---

## 4. Danh sách Chức năng Cốt lõi (Module & CRUD)

### 4.1. Xác thực Chủ sở hữu (`Auth`)
- Đăng nhập bằng tài khoản chủ duy nhất (email/tên đăng nhập + mật khẩu mạnh).
- Duy trì phiên đăng nhập an toàn trên Web (cookie `HttpOnly`) và App Android (lưu token an toàn trên thiết bị).
- Đăng xuất xóa phiên hiện tại; cảnh báo rõ nếu còn thay đổi offline chưa đồng bộ trước khi đăng xuất.

### 4.2. Cây Phân cấp Học tập (`Semesters / Subjects / Chapters`)
- **Học kỳ (`Semester`):** Tạo, đổi tên, đặt khoảng thời gian bắt đầu/kết thúc, đánh dấu học kỳ hiện tại, lưu trữ học kỳ cũ (ẩn khỏi danh sách chính nhưng vẫn tra cứu được).
- **Môn học (`Subject`):** Tạo/sửa/xóa mềm trong một học kỳ, chọn mã màu/nhãn viết tắt (mã môn), xem số ghi chú và deadline sắp tới.
- **Chương / Buổi học (`Chapter`):** Tạo/sửa/sắp xếp thứ tự/xóa mềm trong một môn học để gom nhóm ghi chú theo tiến độ giảng dạy.

### 4.3. Trình soạn thảo Ghi chú & Đính kèm (`Notes / Tags / Attachments`)
- **Ghi chú (`Note`):** Tạo mới nhanh trong bất kỳ chương/môn nào, tự động lưu cục bộ (`auto-save`) sau mỗi nhịp gõ, **Ghim** lên đầu danh sách, gắn nhiều **Tag**, di chuyển ghi chú sang chương/môn khác, xóa mềm vào Thùng rác.
- **Định dạng học tập:** Hỗ trợ phím tắt Markdown (`#`, `##`, `###`, `- [ ]`, ```` ``` ````, `$$...$$`) và thanh công cụ tối giản; hiển thị trực tiếp công thức LaTeX (`KaTeX`) và syntax highlight cho code.
- **Ảnh chụp bảng & PDF:** Chèn ảnh từ máy/thư viện, **chụp trực tiếp bằng camera trên Android**, đính kèm và xem trước file PDF ngay trong ghi chú. Lưu cache cục bộ để mở lại khi offline.

### 4.4. Tìm kiếm & Bộ lọc (`Search & Filter`)
- Tìm toàn văn ngay trên dữ liệu cục bộ (không cần chờ mạng).
- Kết hợp bộ lọc nhanh: theo học kỳ, môn học, tag, chỉ ghi chú đã ghim, hoặc chỉ ghi chú có đính kèm ảnh/PDF.
- Làm nổi bật từ khóa khớp và nhảy thẳng tới đúng ghi chú.

### 4.5. Lịch nhắc Ôn tập & Deadline (`Reminders`)
- Tạo/sửa/đánh dấu hoàn thành/xóa mục nhắc gắn với **môn học** (tùy chọn gắn kèm 1 ghi chú cụ thể để bấm mở ôn ngay).
- Phân loại: `Bài tập / Deadline` hoặc `Ôn tập`, kèm mức ưu tiên (`Thấp` / `Trung bình` / `Cao`) và thời gian nhắc trước hạn.
- Gom nhóm trực quan: `Quá hạn` · `Hôm nay` · `Sắp tới (7 ngày)` · `Đã xong`.
- Bắn thông báo cục bộ trên Android đúng giờ kể cả khi mất mạng.

### 4.6. Đồng bộ Hai chiều & Thùng rác (`Sync & Trash`)
- Tự động đẩy thay đổi cục bộ lên server và kéo thay đổi mới về khi có mạng, khi mở app hoặc khi nhấn nút **Đồng bộ ngay**.
- Hiển thị trạng thái đồng bộ rõ ràng, tối giản: `Đã đồng bộ` · `Đang đồng bộ` · `Offline (chờ đồng bộ N mục)` · `Cần đăng nhập lại` · `Có bản xung đột`.
- Thùng rác giữ các mục đã xóa mềm (học kỳ/môn/chương/ghi chú) trong **30 ngày** để khôi phục hoặc xóa vĩnh viễn.

---

## 5. Luồng Nghiệp vụ Chính & Nhánh Ngoại lệ (Edge Cases)

### 5.1. Ghi chú nhanh trên lớp khi mất mạng → Đồng bộ khi có mạng
```text
Mở Studa trên Android (Offline)
  → Chọn Môn / Chương (đọc từ dữ liệu cục bộ)
  → Tạo ghi chú, gõ nội dung & chụp ảnh bảng
  → Auto-save tức thì vào bộ nhớ cục bộ + đưa thao tác vào hàng đợi đồng bộ
  → UI hiển thị "Offline · Chờ đồng bộ"
  → Khi điện thoại có mạng lại (hoặc người dùng nhấn Đồng bộ)
  → Đẩy ghi chú & file ảnh lên VPS → Kéo các cập nhật mới từ Web về
  → Cập nhật trạng thái "Đã đồng bộ"
```
- **Ngoại lệ mạng chập chờn giữa chừng:** Giao dịch upload thất bại tự động thử lại (retry) theo chu kỳ khi ổn định mạng, tuyệt đối không làm mất nội dung ghi chú đã lưu cục bộ.

### 5.2. Xung đột chỉnh sửa cùng 1 ghi chú trên cả Web và Android
```text
Web và Android cùng sửa Ghi chú A khi chưa đồng bộ xong với nhau
  → Thiết bị đồng bộ sau phát hiện phiên bản trên server mới hơn bản gốc của nó
  → KHÔNG ghi đè im lặng làm mất dữ liệu:
      1. Giữ bản có thời gian cập nhật mới hơn làm Ghi chú A chính
      2. Tự động tạo 1 bản sao "[Xung đột] <Tiêu đề> — <Thiết bị / Thời gian>"
         chứa phiên bản còn lại và gắn nhãn cảnh báo
  → Người dùng mở đối chiếu, giữ phần cần thiết rồi xóa bản sao xung đột
```

### 5.3. Chụp bảng / Upload ảnh hoặc PDF quá dung lượng hoặc sai định dạng
- **Giới hạn chuẩn bản MVP v1:**
  - **Ảnh:** chỉ chấp nhận `JPG`, `JPEG`, `PNG`, `WEBP`; dung lượng **≤ 10 MB / ảnh** (trên Android tự gợi ý/nén ảnh chụp lớn về mức tối ưu đọc chữ rõ ràng mà vẫn nhẹ).
  - **Tài liệu PDF:** chỉ chấp nhận `PDF`; dung lượng **≤ 25 MB / file**.
- **Khi vi phạm:** Chặn ngay tại thiết bị trước khi lưu/gửi, giữ nguyên nội dung ghi chú đang soạn, hiển thị thông báo rõ nguyên nhân và giới hạn cho phép (ví dụ: *"File PDF vượt quá 25 MB, vui lòng nén hoặc tách nhỏ file"*).

### 5.4. Xóa môn học hoặc chương đang có ghi chú
- **Không xóa cứng ngay lập tức.**
- Hiển thị hộp thoại xác nhận nêu rõ số chương/ghi chú bị ảnh hưởng (ví dụ: *"Chuyển môn học này cùng 3 chương và 14 ghi chú vào Thùng rác?"*).
- Khi xác nhận: đánh dấu `soft-delete` cho cả cây con và đồng bộ trạng thái này sang thiết bị còn lại.
- Trong **30 ngày**, người dùng có thể **Khôi phục** nguyên vẹn hoặc **Xóa vĩnh viễn** trong Thùng rác.

### 5.5. Phiên đăng nhập hết hạn khi đang soạn offline
- Khi đang không có mạng hoặc token hết hạn trong lúc soạn: **vẫn cho phép tiếp tục đọc/sửa/tạo ghi chú bình thường ở bộ nhớ cục bộ** (không đá văng ra màn hình đăng nhập làm mất chữ).
- Khi có mạng và quá trình đồng bộ gặp lỗi xác thực (`401`): giữ nguyên hàng đợi cục bộ chưa gửi, hiển thị banner gọn `"Phiên đã hết hạn — Đăng nhập lại để đồng bộ N thay đổi"`.
- Sau khi người dùng đăng nhập lại đúng tài khoản chủ: tự động tiếp tục đồng bộ toàn bộ hàng đợi đang chờ.

---

## 6. Yêu cầu Phi chức năng (NFR)

| Nhóm | Yêu cầu cụ thể |
|---|---|
| **Hiệu năng local** | Mọi thao tác mở môn, chuyển ghi chú, gõ phím, auto-save và tìm kiếm offline phản hồi **< 100 ms** trên thiết bị phổ thông. |
| **Độ tin cậy Offline** | Đọc, tạo, sửa, ghim, gắn tag, tìm kiếm và xem ảnh/PDF đã cache hoạt động **100% khi không có Internet**. |
| **Ngôn ngữ & Học thuật** | Hiển thị chuẩn dấu tiếng Việt (Unicode đầy đủ, không vỡ font trên Web và Android); công thức LaTeX (`KaTeX`) và code block rõ nét, không tràn ngang gây hỏng bố cục mobile. |
| **Trải nghiệm thị giác** | Hỗ trợ **Light Mode & Dark Mode** dịu mắt cho việc đọc/học kéo dài; giao diện Responsive tối ưu cho cả màn hình Laptop và Điện thoại Android. |
| **Bảo mật & Dữ liệu** | Xác thực `fail-closed` cho 1 chủ sở hữu, giao tiếp qua HTTPS, kiểm soát định dạng & dung lượng file đính kèm, lưu file ngoài webroot, không hardcode secret, có quy trình sao lưu dữ liệu VPS định kỳ. |

---

## 7. Tiêu chí Thành công & Nghiệm thu MVP v1 (Definition of Done)

Bản MVP v1 của **Studa** được coi là đạt yêu cầu và sẵn sàng dùng thật hằng ngày khi thỏa mãn đầy đủ 7 tiêu chí:

1. Quản lý trọn vẹn cây `Học kỳ → Môn học → Chương/Buổi học → Ghi chú` kèm Tag và Ghim trên cả Web và Android APK.
2. Soạn thảo mượt với đầy đủ định dạng học tập: `H1–H3`, checklist, code block highlight, công thức LaTeX (`KaTeX`), ảnh chụp bảng (≤ 10 MB) và đính kèm PDF (≤ 25 MB).
3. Chế độ máy bay (tắt hoàn toàn mạng) vẫn mở xem, tạo mới, sửa ghi chú và tìm kiếm toàn văn bình thường; bật mạng lại tự đồng bộ 2 chiều sạch sẽ giữa Web và Android.
4. Kịch bản xung đột (sửa cùng 1 ghi chú trên 2 thiết bị khi offline rồi sync) **không làm mất dữ liệu** của bất kỳ bên nào.
5. Tạo deadline/lịch nhắc theo môn và nhận thông báo nhắc đúng giờ trên Android.
6. Xóa môn học/chương/ghi chú vào Thùng rác 30 ngày và khôi phục lại nguyên vẹn được.
7. Triển khai ổn định trên **VPS + Docker** (HTTPS) và cài đặt sử dụng trực tiếp bằng file **Android APK** trên điện thoại cá nhân.

---

## 8. Quyết định Đã Chốt cho Pha 2 & Pha 3

- **Pha 2 — Kiến trúc & Triển khai (`docs/02-system-architecture.md`):**
  - **Hosting:** Self-host trên **VPS + Docker** (chi tiết cấu hình và quy trình deploy sẽ đối chiếu trực tiếp từ `T:\VPS_Backups` khi sang Pha 2, không ghi thông tin nhạy cảm/IP/mật khẩu vào repo).
  - **Đóng gói Mobile:** **Capacitor** xuất Android APK dùng chung codebase Web.
- **Pha 3 — Thiết kế UX/UI (`docs/DESIGN.md`, `docs/03-ux-flows-wireframes.md`):**
  - **Pipeline nhanh gọn:** **Mobbin** (tham chiếu pattern thật) → **Google Stitch** (sinh phương án màn hình chính & đồng bộ design system) → **`docs/DESIGN.md`** (khóa token & quy tắc UI, không cần Figma).
