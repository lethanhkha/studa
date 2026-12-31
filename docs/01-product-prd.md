# 01 — Đặc tả Sản phẩm (PRD): Studa

| Thuộc tính | Giá trị |
|---|---|
| **Sản phẩm** | Studa — ứng dụng ghi chú học tập cá nhân, offline-first |
| **Phiên bản tài liệu** | v1.0 — Baseline MVP v1 (Gate 1) |
| **Ngày lập / cập nhật** | 29/12/2026 · 30/12/2026 |
| **Người dùng** | 1 chủ sở hữu duy nhất (single-user owner) |
| **Nền tảng** | Web (laptop) + Android APK (Capacitor) |
| **Tài liệu liên quan** | `02-system-architecture.md`, `DESIGN.md`, `03-ux-flows-wireframes.md` |

> **Tóm tắt:** Studa giúp một người học ghi chú nhanh theo cấu trúc học tập, tra cứu tức thì và không mất dữ liệu kể cả khi mất mạng; dữ liệu tự đồng bộ hai chiều giữa Web và Android qua VPS tự host.

---

## 1. Tổng quan & Bài toán

### 1.1. Bài toán
Người học thường xuyên ghi chép rải rác giữa vở giấy, ảnh chụp bảng trên điện thoại, PDF slide và vài ứng dụng ghi chú chung. Hệ quả là:

- Khó tìm lại đúng nội dung, công thức, đoạn code hoặc bài tập theo môn và buổi học.
- Giảng đường có mạng yếu hoặc mất mạng khiến ứng dụng ghi chú trực tuyến không dùng được.
- Dễ quên deadline, lịch ôn tập; dữ liệu quan trọng bị khóa trong dịch vụ bên thứ ba.

### 1.2. Giải pháp
**Studa** là ứng dụng ghi chú học tập **cá nhân, chỉ phục vụ một người dùng duy nhất**, tổ chức theo cây `Học kỳ → Môn học → Chương/Buổi học → Ghi chú`. Ứng dụng ưu tiên ba giá trị: **ghi nhanh — tìm lại tức thì — không mất dữ liệu**, kể cả khi không có Internet.

### 1.3. Bối cảnh sử dụng chính

| Bối cảnh | Thiết bị | Hành vi chính |
|---|---|---|
| Học, ôn bài, làm bài tập | **Laptop — Web** | Soạn nội dung đầy đủ, code block, công thức toán, đính kèm PDF, tìm kiếm và quản lý deadline. |
| Lên lớp, giảng đường mạng yếu/mất mạng | **Điện thoại Android — APK (Capacitor)** | Chụp bảng, gõ ghi chú nhanh, xem lại bài đã cache offline, nhận thông báo nhắc ôn tập/deadline. |

### 1.4. Mục tiêu sản phẩm
- **Nhanh:** thao tác cục bộ và tìm kiếm phản hồi **< 100 ms**.
- **Không mất dữ liệu:** auto-save cục bộ, hàng đợi đồng bộ bền vững, xử lý xung đột bằng bản sao và Thùng rác 30 ngày.
- **Offline thực sự:** đọc, viết, ghim, gắn tag, tìm kiếm và xem tài liệu đã cache hoạt động **100% khi không có mạng**.
- **Tự chủ dữ liệu:** triển khai trên VPS riêng bằng Docker, có sao lưu và khôi phục được.

### 1.5. Định hướng đã chốt
- **Hạ tầng:** self-host **VPS + Docker**.
- **Di động:** đóng gói **Android APK bằng Capacitor** từ codebase Web.
- **Thiết kế (Pha 3):** theo pipeline **Mobbin → Google Stitch → `docs/DESIGN.md`**, không cần Figma. Chi tiết tại mục 8.

---

## 2. Chân dung người dùng & Quyền hạn

**Chân dung:** một sinh viên hoặc người tự học, dùng laptop khi học/ôn bài và điện thoại Android khi lên lớp; cần công cụ gọn nhẹ, không muốn quản trị nhiều tài khoản hay phân quyền phức tạp.

| Khía cạnh | Đặc tả |
|---|---|
| **Vai trò** | `Owner` — **chủ sở hữu duy nhất**, không có vai trò khác. |
| **Quyền hạn** | Toàn quyền tạo, đọc, sửa, ghim, gắn tag, di chuyển, xóa mềm, khôi phục và xóa vĩnh viễn mọi dữ liệu học tập trên cả Web và Android. |
| **Giới hạn** | **Single-user, không multi-tenant**: không đăng ký công khai, không mời thành viên, không phân quyền nhóm, không chia sẻ công khai. |
| **Bảo mật** | Áp dụng nguyên tắc **fail-closed**: bắt buộc đăng nhập bằng tài khoản chủ được cấu hình riêng; mọi API bảo vệ từ chối truy cập khi thiếu hoặc hết phiên; mật khẩu băm mạnh, không lưu mật khẩu/token/secret dạng rõ trong mã nguồn; kết nối HTTPS; kiểm soát chặt tệp tải lên. |
| **Pháp lý & dữ liệu** | Vì chỉ phục vụ cá nhân, không thu thập dữ liệu công chúng hay bên thứ ba, sản phẩm **miễn trừ các trang/thủ tục pháp lý công cộng** (trang chính sách riêng tư công khai, consent marketing, DPIA/CTIA, DPO). Tuy nhiên vẫn giữ kỷ luật bảo vệ dữ liệu, không ghi log nội dung ghi chú và duy trì sao lưu định kỳ. |
| **Sao lưu** | Dữ liệu DB và tệp đính kèm phải được sao lưu định kỳ ra ngoài VPS; có quy trình và kiểm thử khôi phục. |

---

## 3. Phạm vi sản phẩm: In-Scope (MVP v1) & Out-of-Scope (Backlog v1.1+)

| In-Scope — MVP v1 | Out-of-Scope — Backlog v1.1+ |
|---|---|
| **(a) Tổ chức học tập:** phân cấp `Học kỳ → Môn học → Chương/Buổi học → Ghi chú`; mã màu môn học, **Tag**, **Ghim**, lưu trữ học kỳ cũ, Thùng rác 30 ngày. | **Flashcard / Spaced Repetition (SRS):** thẻ ghi nhớ, lặp lại ngắt quãng, lịch ôn thông minh. |
| **(b) Trình soạn thảo & tài liệu:** Markdown/Rich-text linh hoạt; tiêu đề `H1–H3`, checklist, code block tô sáng cú pháp, công thức toán **LaTeX/KaTeX**, chèn ảnh chụp bảng, đính kèm PDF; xem trước nội dung đã cache offline. | **AI tóm tắt:** tóm tắt ghi chú, hỏi đáp trên tài liệu, tìm kiếm ngữ nghĩa, OCR chữ viết tay. |
| **(c) Offline-first & đồng bộ:** đọc/ghi/tìm kiếm 100% khi offline; tự đồng bộ Cloud 2 chiều giữa Web và Android APK (Capacitor), xử lý xung đột không mất dữ liệu. | **Xuất toàn bộ Markdown / Backup JSON tự động:** xuất hàng loạt hoặc sao lưu tự động từ trong ứng dụng (khác với sao lưu hạ tầng ở mục 2). |
| **(d) Lịch nhắc & Deadline:** nhắc ôn tập và deadline bài tập theo môn; trạng thái hoàn thành; nhóm quá hạn/hôm nay/sắp tới; thông báo trên Android và Web. | **Chia sẻ công khai:** link công khai, xuất bản ghi chú, cộng tác nhiều người. |
| **(e) Tìm kiếm nhanh offline:** toàn văn theo tiêu đề, nội dung, môn học, tag; bộ lọc và điều hướng tức thì. | **Khác (chưa ưu tiên):** multi-tenant/nhóm, ứng dụng iOS/desktop native, vẽ tay, ghi âm/STT, đồng bộ Google Calendar, thông báo đẩy nền khi trình duyệt Web đã đóng. |

**Ràng buộc phạm vi MVP v1:**

- Chỉ một tài khoản chủ; không có luồng đăng ký hay chia sẻ.
- Ảnh nhận `JPG/JPEG`, `PNG`, `WEBP` tối đa **10 MB/ảnh**; PDF tối đa **25 MB/tệp**; từ chối `SVG`, `HTML` và định dạng khác.
- Xóa mềm đưa vào Thùng rác **30 ngày**; quá hạn thì không thể khôi phục.
- Thông báo Web chỉ hoạt động khi tab/PWA đang mở và người dùng đã cấp quyền; Android dùng thông báo cục bộ, hoạt động cả khi offline.
- Các mục trong Backlog v1.1+ **không tính vào nghiệm thu MVP v1**; kiến trúc dữ liệu để mở để dễ nâng cấp sau.

---

## 4. Danh sách chức năng cốt lõi (CRUD & hành vi chuẩn)

**Quy ước chung cho mọi module:**

- **Local-first:** mọi thao tác ghi được lưu vào DB cục bộ trước, giao diện cập nhật ngay, sau đó mới xếp hàng đồng bộ; mạng không chặn thao tác soạn thảo.
- **Xóa mềm:** không xóa cứng ngay; mục bị xóa đánh dấu `deleted_at` và vào Thùng rác 30 ngày.
- **Trạng thái màn hình:** mọi màn hình chính có đủ `Đang tải` (skeleton), `Rỗng` (hướng dẫn hành động), `Lỗi` (nêu nguyên nhân + cách khắc phục) và `Có dữ liệu`.
- **Dữ liệu đồng bộ:** mỗi bản ghi có `id`, `updatedAt`, `version`, `deletedAt`; lỗi thao tác không được làm mất nội dung đang soạn.

### 4.1. Xác thực chủ sở hữu (`Auth`)

- **Đăng nhập:** một tài khoản chủ duy nhất (định danh + mật khẩu mạnh). Web giữ phiên bằng cookie `HttpOnly`, `Secure`, `SameSite=Lax`; Android dùng Bearer token lưu an toàn trên thiết bị. Không có luồng đăng ký công khai.
- **Kiểm tra phiên:** mọi API bảo vệ trả `401` khi thiếu hoặc hết hạn phiên. Nếu phiên hết hạn trong lúc đang soạn offline, xử lý theo luồng 5.5 (không đẩy người dùng ra khỏi màn hình soạn thảo).
- **Cập nhật bảo mật:** đổi mật khẩu chủ sở hữu được thực hiện qua thao tác quản trị trên server; không có luồng “quên mật khẩu” tự phục hồi qua email công khai.
- **Đăng xuất:** chỉ khi người dùng chủ động; nếu còn thay đổi offline chưa đồng bộ, hiển thị cảnh báo kèm số lượng và yêu cầu xác nhận trước khi đăng xuất.
- **Kiểm soát:** đăng nhập sai trả thông báo chung (không tiết lộ tài khoản có tồn tại hay không) và bị giới hạn tần suất thử; mọi hành vi xác thực tuân thủ nguyên tắc fail-closed.

### 4.2. Cây Học kỳ → Môn học → Chương/Buổi học

| Thao tác | Hành vi chuẩn |
|---|---|
| **Tạo** | Học kỳ: tên, ngày bắt đầu/kết thúc (tùy chọn). Môn học: thuộc một học kỳ, tên, mã môn ngắn (tùy chọn), một trong 8 màu. Chương/Buổi học: thuộc một môn, tên, thứ tự. Tên là bắt buộc, tự động cắt khoảng trắng đầu/cuối; không tạo mục rỗng. |
| **Đọc** | Cây phân cấp ở thanh bên, mở/đóng gọn; hiển thị số ghi chú và deadline sắp tới của môn; học kỳ đã lưu trữ vẫn tra cứu được nhưng không làm rối danh sách chính. |
| **Cập nhật** | Đổi tên/mã/màu/ngày; đánh dấu học kỳ hiện tại (mặc định mở khi vào ứng dụng); sắp xếp lại chương; di chuyển ghi chú sang chương/môn khác mà giữ nguyên nội dung, tag và đính kèm. |
| **Xóa / Khôi phục** | Xóa học kỳ/môn/chương sẽ **xóa mềm toàn bộ cây con** (chương, ghi chú, mục nhắc liên quan). Hộp thoại xác nhận nêu rõ số lượng bị ảnh hưởng. Có thể khôi phục nguyên cây trong 30 ngày; xóa vĩnh viễn cần xác nhận lần hai. |

### 4.3. Trình soạn thảo & Đính kèm (`Notes / Tags / Attachments`)

- **Tạo & Đọc:** tạo ghi chú trong một môn/chương (chương có thể để trống), tiêu đề mặc định *“Ghi chú chưa đặt tên”*; tự động lưu cục bộ sau mỗi nhịp ngừng gõ (khoảng 300 ms) và khi rời ghi chú/đổi màn hình. Mở lại ghi chú hiển thị đầy đủ nội dung, ảnh, PDF đã cache.
- **Định dạng học tập:** tiêu đề `H1–H3`, in đậm/nghiêng/gạch chân, checklist, trích dẫn, bảng cơ bản, code block tô sáng cú pháp, công thức toán **LaTeX (`KaTeX`)** dạng inline/block; hỗ trợ phím tắt Markdown và thanh công cụ tối giản.
- **Tag & Ghim:** gắn nhiều tag cho ghi chú, lọc theo tag; ghim/bỏ ghim để đưa ghi chú quan trọng lên đầu danh sách.
- **Đính kèm:** ảnh `JPG/JPEG`, `PNG`, `WEBP` tối đa **10 MB/ảnh** (chọn từ thư viện hoặc chụp trực tiếp bằng camera trên Android); PDF tối đa **25 MB/tệp**. Kiểm tra phần mở rộng, MIME và magic bytes ở cả thiết bị lẫn server; từ chối `SVG`, `HTML`, tệp thực thi, tệp hỏng/rỗng. Tệp lưu với tên UUID ngoài webroot và được cache để xem offline.
- **Cập nhật & Di chuyển:** sửa tiêu đề/nội dung, ghim/bỏ ghim, gắn/bỏ tag, di chuyển ghi chú sang chương/môn khác; mọi thay đổi vào hàng đợi đồng bộ.
- **Xóa:** xóa mềm ghi chú vào Thùng rác 30 ngày; có thể khôi phục. Bản sao xung đột được đánh dấu `[Xung đột]`, không ghim và có thể sửa, đổi tên hoặc xóa như ghi chú thường.

### 4.4. Tìm kiếm & Bộ lọc (`Search & Filter`)

- **Truy vấn:** tìm toàn văn trên dữ liệu cục bộ theo **tiêu đề, nội dung, tên môn học và tag**; không phân biệt hoa/thường; tìm được tiếng Việt **có dấu và không dấu**; tô sáng từ khóa khớp nhưng giữ nguyên dấu gốc.
- **Điều hướng:** mở nhanh bằng `Ctrl/Cmd + K` trên Web hoặc tab Tìm kiếm trên Android; chọn kết quả mở thẳng đúng ghi chú trong chương/môn tương ứng.
- **Bộ lọc:** kết hợp từ khóa với học kỳ, môn học, tag, chỉ ghi chú đã ghim, chỉ có ảnh, chỉ có PDF.
- **Hành vi chuẩn:** kết quả cập nhật khi gõ (mục tiêu < 100 ms), không cần mạng; không có kết quả thì gợi ý xóa bớt bộ lọc hoặc tạo ghi chú mới. Không hỗ trợ OCR ảnh/PDF hay tìm kiếm ngữ nghĩa bằng AI trong MVP v1.

### 4.5. Lịch nhắc & Deadline (`Reminders`)

- **Tạo & Đọc:** mục nhắc gắn với một **môn học** (bắt buộc) và tùy chọn liên kết một ghi chú ôn tập; gồm tiêu đề, loại (`Deadline` hoặc `Ôn tập`), mức ưu tiên (`Thấp` / `Trung bình` / `Cao`), hạn chót, thời gian nhắc trước hạn (mặc định 60 phút, từ 0 đến 7 ngày). Danh sách gom nhóm `Quá hạn`, `Hôm nay`, `Sắp tới (7 ngày)`, `Đã xong`.
- **Cập nhật:** sửa nội dung, môn, hạn, mức ưu tiên; đánh dấu hoàn thành/chưa hoàn thành; lịch thông báo được đặt lại hoặc hủy tương ứng.
- **Xóa:** xóa mềm vào Thùng rác 30 ngày và hủy lịch nhắc đã đặt; khôi phục thì tính lại lịch nhắc nếu hạn còn hiệu lực.
- **Thông báo Android:** dùng thông báo cục bộ (`@capacitor/local-notifications`), đặt trước hạn theo thời gian nhắc; hoạt động khi mất mạng và khi ứng dụng đóng. Hủy/đổi lịch phải cập nhật lại thông báo đã đặt.
- **Thông báo Web:** dùng Web Notifications khi người dùng đã cấp quyền và tab/PWA đang mở tại thời điểm nhắc; luôn có nhắc trong ứng dụng làm phương án dự phòng. MVP v1 **không** cam kết đẩy nền khi trình duyệt Web đã đóng.
- **Quyền thông báo:** nếu người dùng từ chối quyền, mục nhắc vẫn được lưu và hiển thị trong ứng dụng; không lặp lại yêu cầu quyền gây phiền.

### 4.6. Đồng bộ Offline/Online (`Sync`) & Thùng rác

- **Lưu cục bộ trước:** ghi chú, cây học tập, tag, đính kèm và mục nhắc được đọc/ghi từ DB cục bộ; thay đổi chưa gửi nằm trong hàng đợi bền vững (`outbox`) cùng bản cache tệp.
- **Kích hoạt đồng bộ:** tự động khi mở ứng dụng, khi có mạng trở lại, sau thay đổi cục bộ (gom nhóm ngắn) và khi người dùng bấm **Đồng bộ ngay**; đồng bộ **2 chiều** theo delta (đẩy thay đổi cục bộ lên VPS, kéo thay đổi mới từ VPS về).
- **Hành vi chuẩn:** thao tác đẩy có tính idempotent (không tạo bản trùng khi thử lại); lỗi mạng/5xx được thử lại với khoảng chờ tăng dần và **không xóa outbox**; tệp đính kèm hợp lệ được tải lên cùng ghi chú và tiếp tục thử lại nếu gián đoạn.
- **Trạng thái hiển thị:** `Đã đồng bộ` · `Đang đồng bộ` · `Offline (chờ đồng bộ N mục)` · `Cần đăng nhập lại` · `Có bản xung đột`.
- **Xung đột:** không ghi đè im lặng; giữ bản mới nhất và tạo bản sao đối chiếu theo luồng 5.2. **Hết phiên:** giữ nguyên outbox và làm theo luồng 5.5.
- **Thùng rác:** giữ học kỳ, môn học, chương/buổi học, ghi chú và mục nhắc đã xóa mềm trong **30 ngày**; hỗ trợ `Khôi phục` và `Xóa vĩnh viễn` (xác nhận lần hai). Trạng thái xóa/khôi phục được đồng bộ giữa các thiết bị; quá 30 ngày, mục và tệp không còn tham chiếu sẽ được dọn theo quy trình vận hành và không thể khôi phục.

---

## 5. Luồng nghiệp vụ chính & Nhánh ngoại lệ (Edge Cases)

Năm luồng dưới đây là bộ kịch bản bắt buộc dùng cho nghiệm thu MVP v1.

### 5.1. Ghi chú nhanh trên lớp khi mất mạng → đồng bộ khi có mạng

```text
[Android · Offline]
Mở Studa → chọn Môn học / Chương (đọc từ DB cục bộ)
  → Tạo ghi chú, gõ nội dung, chụp ảnh bảng (hợp lệ: ≤ 10 MB)
  → Auto-save vào DB cục bộ + đưa thao tác và tệp vào outbox
  → UI hiển thị "Offline · Chờ đồng bộ N mục"
  → Có mạng trở lại (hoặc bấm "Đồng bộ ngay")
  → Đẩy thay đổi + tệp lên VPS → Kéo cập nhật mới từ Web về
  → UI chuyển sang "Đã đồng bộ"
```

**Nhánh ngoại lệ:**
- Mạng chập chờn hoặc mất giữa lúc tải tệp: giữ nguyên outbox và tệp trong cache, thử lại với khoảng chờ tăng dần; ghi chú vẫn mở/sửa bình thường, không khóa trình soạn thảo.
- Ảnh vượt 10 MB hoặc sai định dạng: chặn theo 5.3, không đưa tệp vào outbox, nội dung ghi chú vẫn được lưu.
- Gặp `401` khi đồng bộ: xử lý theo 5.5. Phát sinh xung đột: xử lý theo 5.2.

### 5.2. Xung đột khi cùng sửa một ghi chú trên Web và Android

```text
Web và Android cùng sửa Ghi chú A từ cùng phiên bản gốc (offline)
  → Mỗi bên lưu cục bộ + đưa thay đổi vào outbox
  → Bên đồng bộ sau gửi thay đổi với baseVersion cũ hơn version hiện tại trên VPS
     và tiêu đề/nội dung thực sự khác → phát sinh xung đột
  → KHÔNG ghi đè im lặng, KHÔNG xóa bản nào:
       1. Bản có updatedAt mới hơn được giữ làm Ghi chú A chính
          (nếu bằng nhau, bản vừa đồng bộ được giữ làm chính)
       2. Bản còn lại được tạo thành ghi chú mới "[Xung đột] <Tiêu đề gốc>",
          gắn is_conflict_copy = true, cùng môn/chương, không ghim
  → VPS trả về bản chính + bản sao; thiết bị cập nhật cục bộ
     và hiện banner "Phát hiện xung đột — bản còn lại đã được giữ an toàn"
  → Người dùng mở bản sao để đối chiếu, chép phần cần giữ rồi xóa bản sao
```

**Bảo đảm & nhánh ngoại lệ:**
- Không mất tiêu đề, nội dung văn bản hay định dạng của bên nào; bản sao dùng để đối chiếu, không tự động gộp và không tự động ghi đè bản chính.
- Đồng bộ lại bản sao không tạo thêm xung đột mới; xóa bản sao đi vào Thùng rác 30 ngày như ghi chú thường.
- Nếu hai bên sửa ra nội dung giống hệt nhau thì không tạo bản sao; nếu chỉ khác metadata (ví dụ ghim) thì cập nhật bình thường.

### 5.3. Chụp bảng / upload ảnh hoặc PDF quá dung lượng hoặc sai định dạng

| Loại tệp | Định dạng chấp nhận | Giới hạn | Khi vi phạm |
|---|---|---|---|
| **Ảnh chụp bảng/ảnh minh họa** | `JPG`, `JPEG`, `PNG`, `WEBP` | **≤ 10 MB / ảnh** | Chặn ngay, giữ nguyên nội dung đang soạn, báo rõ giới hạn và định dạng hợp lệ. |
| **Tài liệu PDF** | `PDF` | **≤ 25 MB / tệp** | Chặn ngay, giữ nguyên nội dung đang soạn, báo rõ giới hạn (ví dụ: *“PDF vượt quá 25 MB, vui lòng nén hoặc tách nhỏ tệp”*). |

**Hành vi chuẩn:**
- Kiểm tra tại thiết bị ngay khi chọn/chụp tệp (phần mở rộng, MIME, magic bytes, dung lượng); tệp hợp lệ được lưu cache cục bộ và hiển thị trong ghi chú.
- Từ chối `SVG`, `HTML`, tệp thực thi, tệp rỗng hoặc tệp giả mạo định dạng. Server kiểm tra lại toàn bộ điều kiện; không lưu tệp không hợp lệ và không làm hỏng ghi chú.
- Ảnh chụp vượt 10 MB: đề nghị nén xuống ≤ 10 MB với chất lượng còn đọc rõ chữ; nếu người dùng hủy thì tệp không được chèn.
- Tệp hợp lệ nhưng lỗi mạng khi tải lên **không phải lỗi định dạng**: tệp vẫn nằm trong cache, ở trạng thái chờ tải lên và được thử lại; nội dung ghi chú vẫn được lưu an toàn.

### 5.4. Xóa môn học/chương đang có ghi chú

```text
Người dùng chọn Xóa trên Môn học M (hoặc Chương C) đang có ghi chú
  → Hộp thoại xác nhận: "Chuyển môn học này cùng X chương và Y ghi chú vào Thùng rác?"
  → Xác nhận → soft-delete toàn bộ cây con (chương, ghi chú, mục nhắc liên quan)
     → ẩn khỏi cây/danh sách, xuất hiện trong Thùng rác, đồng bộ sang thiết bị khác
  → Trong 30 ngày: "Khôi phục" đưa lại nguyên cây; hoặc "Xóa vĩnh viễn" (xác nhận lần 2)
  → Quá 30 ngày: không thể khôi phục; dữ liệu và tệp không còn tham chiếu được dọn
```

**Nhánh ngoại lệ:**
- Hủy hộp thoại: không có thay đổi nào.
- Xóa khi offline: vẫn thực hiện cục bộ và đưa vào outbox, đồng bộ khi có mạng.
- Khôi phục mục con khi mục cha vẫn nằm trong Thùng rác: khôi phục kèm chuỗi cha còn thiếu để không tạo mục mồ côi.
- Xóa vĩnh viễn không thể hoàn tác; lịch nhắc liên quan bị hủy. Hộp thoại xác nhận lần hai phải nêu rõ hệ quả này.

### 5.5. Phiên đăng nhập hết hạn khi đang soạn offline

```text
Người dùng đang soạn Ghi chú N (Web hoặc Android), không có mạng
  → Auto-save cục bộ vẫn chạy; không chuyển màn hình, không xóa bản nháp
  → Có mạng trở lại, đồng bộ gọi API → nhận 401
  → Giữ nguyên dữ liệu cục bộ + outbox; trạng thái "Cần đăng nhập lại"
  → Banner: "Phiên đã hết hạn — Đăng nhập lại để đồng bộ N thay đổi"
  → Người dùng đăng nhập lại đúng tài khoản chủ
  → Ứng dụng tự động đồng bộ hàng đợi đang chờ → "Đã đồng bộ"
```

**Nhánh ngoại lệ:**
- Đăng nhập sai hoặc mất mạng khi đang đăng nhập lại: outbox và bản nháp vẫn nguyên, banner tiếp tục nhắc; không có thao tác nào xóa dữ liệu cục bộ.
- Đóng ứng dụng trước khi đăng nhập lại: dữ liệu và outbox tồn tại qua lần mở sau; trạng thái `Cần đăng nhập lại` vẫn hiển thị khi có mạng.
- Sau khi đăng nhập lại thành công, nếu ghi chú phát sinh xung đột với bản trên VPS thì áp dụng 5.2; không ghi đè làm mất nội dung.

---

## 6. Yêu cầu phi chức năng (NFR)

| Nhóm | Yêu cầu bắt buộc | Cách nghiệm thu |
|---|---|---|
| **Hiệu năng local** | Mở môn/ghi chú, gõ phím, auto-save, ghim/gắn tag, lọc và tìm kiếm offline phản hồi **< 100 ms** trên thiết bị đích với lượng dữ liệu cá nhân điển hình. | Đo bằng công cụ performance trên Web và Android; kiểm tra trực tiếp các thao tác chính, không có độ trễ cảm nhận rõ. |
| **Hoạt động offline** | Đọc, tạo, sửa, ghim, gắn tag, xóa mềm, tìm kiếm và xem ảnh/PDF đã cache hoạt động **100% khi không có mạng**; không có thao tác nào bị chặn bởi lời gọi mạng. | Chế độ máy bay trên Android và chế độ offline trên trình duyệt Web; chạy các kịch bản 5.1 và 5.5. |
| **Tiếng Việt & học thuật** | Hiển thị tiếng Việt Unicode đủ dấu, không lỗi font; tìm kiếm đúng cả có dấu và không dấu; công thức toán **KaTeX** và code block hiển thị rõ ràng, không tràn phá bố cục mobile (khối dài được cuộn ngang trong khung). | Bộ mẫu ghi chú có tiếng Việt đủ dấu, công thức dài, code block dài, kiểm tra trên cả Web và Android. |
| **Light/Dark mode** | Hỗ trợ đầy đủ **Light Mode** và **Dark Mode** dịu mắt cho việc đọc/học kéo dài; tương phản chữ/nền đủ rõ, không chói hoặc nhấp nháy khi chuyển; ghi nhớ lựa chọn; mọi màn hình và trạng thái đều được áp dụng. | Đối chiếu trực quan với token trong `DESIGN.md` trên các màn hình chính, cả bốn trạng thái tải/rỗng/lỗi/có dữ liệu. |
| **Bảo mật single-user fail-closed** | Một chủ sở hữu; không đăng ký công khai; API bảo vệ từ chối khi thiếu/hết phiên; mật khẩu băm mạnh, token phiên không lưu dạng rõ; giới hạn tần suất đăng nhập; HTTPS; tệp tải lên được kiểm tra magic bytes và lưu ngoài webroot; không hardcode secret. | Kiểm thử bảo mật: truy cập không phiên trả `401`, đăng ký công khai bị từ chối, tệp độc hại bị chặn, rà soát secret trong mã nguồn. |
| **Toàn vẹn & sao lưu dữ liệu** | Outbox không mất khi lỗi mạng/`401`; xung đột không mất nội dung; Thùng rác giữ 30 ngày; DB và tệp đính kèm được sao lưu định kỳ ra ngoài VPS và khôi phục thử thành công. | Chạy bộ kịch bản 5.1–5.5; diễn tập khôi phục từ bản sao lưu và đối chiếu dữ liệu sau khôi phục. |
| **Tương thích & responsive** | Web dùng thuận tiện trên laptop với trình duyệt hiện đại; Android APK cài trực tiếp và thao tác cảm ứng gọn gàng trên điện thoại. | Kiểm tra trên laptop và điện thoại Android thật; không có lỗi bố cục nghiêm trọng ở màn hình phổ biến. |

---

## 7. Tiêu chí thành công & Nghiệm thu MVP v1 (Definition of Done)

### 7.1. Tiêu chí thành công

- **Giá trị cốt lõi:** người dùng ghi chú nhanh trên lớp khi mất mạng, xem lại bài offline và thấy dữ liệu tự đồng bộ khi có mạng mà không phải thao tác kỹ thuật.
- **Không mất dữ liệu:** 100% kịch bản xung đột, hết phiên, tải tệp lỗi và xóa nhầm (trong 30 ngày) đều được xử lý an toàn; không mất nội dung ghi chú.
- **Tốc độ & tra cứu:** thao tác cục bộ và tìm kiếm đạt **< 100 ms** trong kiểm thử; tìm đúng ghi chú theo tiêu đề, nội dung, môn học và tag.
- **Vận hành thật:** Web và Android APK dùng ổn định hằng ngày; hệ thống chạy trên VPS + Docker với HTTPS; sao lưu khôi phục được; không còn lỗi P0/P1 trong nghiệm thu.

### 7.2. Definition of Done — MVP v1

MVP v1 chỉ được nghiệm thu khi tất cả các mục sau đều đạt:

- [ ] **Phạm vi:** toàn bộ (a)–(e) trong mục 3 hoạt động end-to-end trên Web và Android APK; không có tính năng Backlog v1.1+ nào là điều kiện bắt buộc.
- [ ] **Xác thực:** một tài khoản chủ, fail-closed, không có đăng ký công khai; đăng nhập/đăng xuất đúng; `401` khi hết phiên không làm mất outbox và tự đồng bộ tiếp sau khi đăng nhập lại.
- [ ] **Tổ chức & Thùng rác:** CRUD cây học kỳ/môn/chương, ghi chú, tag, ghim; xóa môn/chương đang có ghi chú đưa cả cây con vào Thùng rác 30 ngày, khôi phục nguyên vẹn; xóa vĩnh viễn cần xác nhận lần hai.
- [ ] **Soạn thảo & đính kèm:** `H1–H3`, checklist, code block tô sáng, công thức LaTeX/KaTeX; ảnh `JPG/PNG/WEBP` ≤ 10 MB và PDF ≤ 25 MB hoạt động; tệp sai định dạng/quá dung lượng bị chặn với thông báo rõ và không làm mất bản nháp; tệp đã cache xem được offline.
- [ ] **Offline & đồng bộ:** ở chế độ máy bay vẫn đọc/ghi/tìm kiếm bình thường; có mạng tự đồng bộ 2 chiều; xung đột giữ bản mới nhất và tạo bản sao `[Xung đột]` không mất chữ; thử lại không nhân đôi dữ liệu.
- [ ] **Tìm kiếm:** tìm offline theo tiêu đề, nội dung, môn học, tag; kết hợp bộ lọc; mở đúng ghi chú; đáp ứng ngưỡng < 100 ms với dữ liệu kiểm thử.
- [ ] **Nhắc việc & thông báo:** CRUD deadline/ôn tập theo môn, đủ 4 nhóm trạng thái; Android nhận thông báo cục bộ đúng giờ trên thiết bị thật, kể cả khi offline; Web nhắc khi tab/PWA đang mở và đã cấp quyền, có phương án dự phòng trong ứng dụng.
- [ ] **Chất lượng, bảo mật & triển khai:** tiếng Việt/KaTeX/Light-Dark đạt NFR; kiểm thử tự động, typecheck, lint và build đều đạt; hệ thống chạy production trên VPS + Docker qua HTTPS; sao lưu/khôi phục đã diễn tập; APK cài đặt và sử dụng được; không còn lỗi P0/P1 mở.

---

## 8. Các quyết định đã chốt cho Pha 2 & Pha 3

| Pha | Quyết định đã chốt | Đầu ra & ràng buộc |
|---|---|---|
| **Pha 2 — Kiến trúc & triển khai** | **Self-host trên VPS riêng + Docker** (Docker Compose), có reverse proxy HTTPS, volume bền vững cho DB và tệp đính kèm; quy trình CI/CD và vận hành theo `02-system-architecture.md` và `06-operations-maintenance.md`. | Bản production chạy HTTPS; không đưa IP, mật khẩu, token hay secret thật vào repo; có sao lưu định kỳ và phương án khôi phục. |
| **Pha 2 — Ứng dụng Android** | Đóng gói **Capacitor APK** dùng chung codebase Web; dùng cầu nối native cho camera và thông báo cục bộ. | APK cài trực tiếp trên điện thoại Android cá nhân; không phát triển ứng dụng native riêng trong MVP v1. |
| **Pha 3 — Thiết kế UX/UI** | Pipeline **Mobbin → Google Stitch → `docs/DESIGN.md`**, **không cần Figma**: Mobbin để tham chiếu pattern thật; Google Stitch để sinh phương án màn hình chính; `DESIGN.md` khóa token màu Light/Dark, typography, spacing, component và trạng thái UI. | `DESIGN.md` và `03-ux-flows-wireframes.md` là nguồn chuẩn khi triển khai giao diện; mọi màn hình phải bám token và trạng thái đã khóa. |

**Hiệu lực:** các quyết định trên là baseline cho MVP v1. Mọi thay đổi về phạm vi, kiến trúc hoặc thiết kế cần cập nhật PRD và các tài liệu liên quan tương ứng.
