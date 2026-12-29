# 06 — Vận hành, Bảo trì & Tiến hóa Sản phẩm: **Studa** (Pha 8)

> **Phiên bản:** v1.0  
> **Đối tượng:** Chủ dự án (tự vận hành 1 container `studa-web:3300` trên VPS Docker + Caddy + PostgreSQL).  
> **Lưu ý bảo mật:** Không lưu mật khẩu, IP thật hay token trong tài liệu này.

---

## 1. Giám sát & Logging

- **Health check tự động:** `GET /api/v1/health` (kiểm tra kết nối PostgreSQL, trả `200 OK` hoặc `503`). Docker Compose kiểm tra mỗi `5s` để phục vụ zero-downtime `docker rollout studa-web`.
- **Xem log container:**
  ```bash
  cd /opt/apps
  docker compose logs -f --tail=100 studa-web
  ```
- **Truy vết lỗi:** Mọi phản hồi lỗi API đều kèm `requestId` (header `X-Request-Id` và trường `error.requestId`).
- **Theo dõi RAM/CPU:** Container được giới hạn `mem_limit: 192m`. Kiểm tra nhanh bằng:
  ```bash
  docker stats --no-stream studa-web
  ```

---

## 2. Sao lưu & Khôi phục Dữ liệu (Backup & Restore)

Cần sao lưu **đồng thời** 2 nguồn dữ liệu để không mất ảnh/PDF liên kết với ghi chú:

1. **PostgreSQL (`studa_db`):**
   ```bash
   # Sao lưu (chạy cron hàng ngày hoặc trước khi migration)
   docker exec -t infra-postgres pg_dump -U <db_user> -Fc studa_db > /opt/backups/studa_$(date +%F).dump

   # Khôi phục thử nghiệm vào DB tạm để xác minh bản backup
   docker exec -i infra-postgres pg_restore -U <db_user> -d studa_restore_test < /opt/backups/studa_YYYY-MM-DD.dump
   ```
2. **Thư mục tệp đính kèm (`apps_studa_uploads` tại `/data/uploads`):**
   ```bash
   docker run --rm -v apps_studa_uploads:/data:ro -v /opt/backups:/backup alpine \
     tar czf /backup/studa_uploads_$(date +%F).tar.gz -C /data .
   ```
3. **Dọn dẹp định kỳ (tuần/tháng):**
   - Xóa các phiên `auth_sessions` có `expires_at < now()`.
   - Kiểm tra dung lượng `/data/uploads` và dọn các tệp mồ côi của bản ghi đã xóa vĩnh viễn quá **30 ngày**.

---

## 3. Quy trình Sửa lỗi Chuẩn (Bugfix Protocol)

Mỗi khi phát hiện lỗi trong quá trình dùng thật:
1. **Reproduce:** Tái hiện tối thiểu (ghi chú/viewport/môi trường nào).
2. **Root Cause:** Xác định đúng nguyên nhân gốc, tránh vá tạm che triệu chứng.
3. **Regression Test:** Viết thêm ca test tự động khóa lỗi đó trong `server/tests/` hoặc `client/tests/`.
4. **Fix & Verify:** Sửa tối thiểu đúng điểm gốc, chạy đủ `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
5. **Sync Docs:** Nếu hành vi hoặc API thay đổi, cập nhật tài liệu tương ứng trong `docs/`.

---

## 4. Bảo trì Định kỳ & Nợ kỹ thuật

- **Hàng tháng:** Chạy `npm audit` và cập nhật các bản vá bảo mật cho dependency quan trọng (`hono`, `drizzle-orm`, `argon2`, `@tiptap/*`, `katex`).
- **Rollout & Rollback:**
  - Nếu bản deploy mới gặp sự cố, đổi tag image về SHA ổn định trước đó trên GHCR trong `docker-compose.yml`, sau đó chạy `docker compose pull studa-web && docker rollout studa-web`.
- **Nợ kỹ thuật ghi nhận cho v1.1:**
  - Tách dynamic chunk (`import()`) cho TipTap, `lowlight` và `katex` để giảm main bundle client (`1,448 kB` / `439 kB` gzip) xuống `< 500 kB`.
  - Hoàn thiện Visual QA trực quan ở các viewport `1280px`, `390px`, `360px` và thử thông báo cục bộ trên thiết bị Android APK thực (`TC-03`, `TC-07`, `TC-12`, `TC-16`).

---

## 5. Lộ trình Tiến hóa Sản phẩm (`v1.1+`)

Các tính năng mở rộng sau MVP v1 (chỉ triển khai khi có nhu cầu thực tế):
1. **Export Markdown & Backup JSON toàn bộ** (tải offline mọi học kỳ/môn học/ghi chú).
2. **Flashcards & Ôn tập ngắt quãng (SRS)** gắn trực tiếp với từng chương học.
3. **Tóm tắt ghi chú & gợi ý câu hỏi ôn tập bằng AI** (tùy chọn).

Mọi tính năng mới đi theo vòng rút gọn:
`Cập nhật PRD (docs/01) → Kiểm tra ảnh hưởng Kiến trúc/DB (docs/02) → Tuân thủ DESIGN.md → Triển khai theo lát cắt & Test → Release`.
