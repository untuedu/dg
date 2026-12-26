# DG — nền tảng đấu giá trực tuyến

Ứng dụng gồm frontend React/Vite, backend Spring Boot, PostgreSQL và cập nhật giá qua WebSocket STOMP. Frontend chỉ hiển thị dữ liệu trả về từ API.

## Chạy local

1. Cài Node.js 20+, Java 17+ và đảm bảo PostgreSQL truy cập được tại `192.168.2.99:5000`.
2. Chạy API trong `backend/auction`: `./mvnw spring-boot:run` (Windows: `mvnw.cmd spring-boot:run`). Backend mặc định kết nối `jdbc:postgresql://192.168.2.99:5000/postgres` với user `admin`, password `admin`. Có thể ghi đè bằng `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` và `DATABASE_DRIVER`.
3. Chạy giao diện trong `frontend`: `npm install`, rồi `npm run dev`.

API mặc định tại `http://localhost:8080`, giao diện tại `http://localhost:5173`. CORS có thể cấu hình bằng `CORS_ALLOWED_ORIGINS`.

## Màn hình frontend

Frontend có các màn hình Tổng quan, Khám phá và lọc phiên, Theo dõi giá với biểu đồ từ lịch sử trả giá thật, Kết quả đấu giá, Lịch sử đấu giá, Thông báo, Tài khoản, Tài sản của tôi và Quản trị. Bidder xem lịch sử cá nhân và đặt giá; auctioneer đăng phiên và xem lượt trả giá trên các phiên của mình; admin quản lý tài khoản/vai trò, danh mục và phiên.

## Chuyển sang PostgreSQL

Backend hiện kết nối trực tiếp tới PostgreSQL theo cấu hình trong `application.properties`. Nếu dùng PostgreSQL riêng của dự án thay cho máy chủ trên, khởi chạy bằng `docker compose up -d postgres`. Để tạo đầy đủ bảng/index và nạp bộ dữ liệu kiểm thử (25 tài khoản, 48 phiên đấu giá, 256 lượt trả giá), chạy PowerShell từ thư mục gốc dự án:

```powershell
psql -h localhost -p 5432 -U bidora -d bidora -f database/schema-postgres.sql
psql -h localhost -p 5432 -U bidora -d bidora -f database/seed-test-data.sql
```

Mật khẩu PostgreSQL theo `docker-compose.yml` là `bidora`. Seed có thể chạy lại, không xóa dữ liệu hiện có. Tài khoản mới dùng chung mật khẩu `Test1234!`: `admin@dg.test`; `auctioneer01@dg.test` đến `auctioneer03@dg.test`; `bidder01@dg.test` đến `bidder20@dg.test`.

Nếu đã tạo các tài khoản test bằng bản seed cũ, cập nhật lại riêng mật khẩu bằng `psql -h localhost -p 5432 -U bidora -d bidora -f database/reset-test-passwords.sql`.

Các phiên test có ảnh minh họa theo danh mục. Nếu dữ liệu đã được seed trước khi bổ sung ảnh, cập nhật ảnh bằng `psql -h localhost -p 5432 -U bidora -d bidora -f database/update-test-auction-images.sql`.

Sau đó đặt biến môi trường backend rồi khởi động ứng dụng:

```powershell
$env:DATABASE_URL = 'jdbc:postgresql://localhost:5432/bidora'
$env:DATABASE_USERNAME = 'bidora'
$env:DATABASE_PASSWORD = 'bidora'
$env:DATABASE_DRIVER = 'org.postgresql.Driver'
cd backend/auction
./mvnw.cmd spring-boot:run
```

Nếu chỉ cần tạo database mà chưa dùng Docker, tạo database `bidora` trước bằng `createdb -U postgres bidora`, rồi chạy hai lệnh `psql` ở trên với tài khoản PostgreSQL có quyền tạo bảng. H2 vẫn là mặc định khi không đặt biến môi trường; H2 nạp dữ liệu demo nhỏ hơn từ backend. Dữ liệu H2 không tự chuyển sang PostgreSQL.

## Tài khoản và API

Dữ liệu khởi tạo có bidder `demo@bidora.vn` / `Bidora123!`, bidder thứ hai `bidder2@bidora.vn` / `BidoraBidder123!`, auctioneer `auctioneer@bidora.vn` / `Auctioneer123!`, và quản trị viên `admin@bidora.vn` / `BidoraAdmin123!`. H2 tạo một số lượt trả giá mẫu ở backend để biểu đồ và lịch sử có dữ liệu ban đầu. Khi đăng ký, người dùng chọn BIDDER hoặc AUCTIONEER; vai trò ADMIN chỉ do quản trị viên cấp. Gửi token dạng `Authorization: Bearer <token>` cho các thao tác được vai trò cho phép. Chỉ BIDDER được trả giá; AUCTIONEER quản lý phiên của mình; ADMIN quản lý toàn hệ thống và gán vai trò người dùng.

- `GET /api/auctions`, `GET /api/auctions/{id}`, `GET /api/me`
- `POST /api/auctions`, `POST /api/auctions/{id}/bids`
- `GET /api/auctions/{id}/bids`, `GET /api/auctions/{id}/chart`
- `GET /api/me/bids` (BIDDER), `GET /api/auctioneer/bids` (AUCTIONEER), `GET /api/admin/bids` (ADMIN)
- WebSocket STOMP endpoint `/ws`; theo dõi `/topic/auctions/{id}` và `/topic/auctions/{id}/bids`.

Phiên đấu giá tự đóng bằng tác vụ nền. Việc trả giá chạy trong transaction có pessimistic lock trên phiên và kiểm tra bước giá để tránh ghi nhận giá sai khi có nhiều lượt đấu cùng lúc.
