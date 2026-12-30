# Phòng 1204 — Quản lý & Chia tiền sinh hoạt hằng tháng

Ứng dụng web tương tác chia tiền sinh hoạt cho **Phòng 1204** (React + Vite + TypeScript + Tailwind CSS), tối ưu deploy lên **GitHub Pages** và đồng bộ hai chiều với Google Sheets qua **Google Apps Script (`Code.gs`)**.

## Tính năng chính

- **7 thành viên & phân quyền rõ ràng:** `Luân`, `Minh`, `Vĩnh`, `Khang` (Admin), `Trọng`, `Thịnh`, `Tiến`.
  - Thành viên chọn tên trực tiếp (lưu `localStorage`, không cần mật khẩu/PIN) để chỉnh **Ngày vắng / Số ngày ở** và báo **“Đã chuyển khoản”** cho chính mình.
  - **`Minh` & `Trọng`**: thêm/xóa lượt lấy nước uống kèm nút **`+1 bình hôm nay`**.
  - **`Khang` (Admin)**: mở khóa bằng `ADMIN_KEY` xác thực phía server (lưu tạm trong `sessionStorage`), tạo tháng mới thủ công, sửa hóa đơn, cấu hình **giới hạn ngày vắng (`dateRangeStart` – `dateRangeEnd`)**, nhập **ghi chú chung & ghi chú riêng cho từng thành viên**, xác nhận/hủy xác nhận thanh toán, khóa/mở sổ tháng và xem **Audit Log**.
- **Date Picker lịch tháng có giới hạn chu kỳ:** hỗ trợ chọn nhiều ngày rời rạc hoặc nhiều khoảng ngày (kể cả chu kỳ vắt qua 2 tháng dương lịch như `26/11 → 25/12` hay `01/12 → 02/01`), khóa cứng các ngày ngoài `[dateRangeStart, dateRangeEnd]` ở cả giao diện lẫn server `Code.gs` (không áp dụng cho ngày lấy nước uống).
- **Khung ghi chú từ quản lý (tự ẩn khi trống):** mỗi thành viên chỉ thấy `Ghi chú tháng từ quản lý` và/hoặc `Ghi chú riêng` của chính mình khi có nội dung; tự ẩn hoàn toàn nếu cả hai đều trống. Admin vẫn cập nhật được ghi chú kể cả khi tháng đã khóa sổ.
- **Tôn trọng công thức tùy chỉnh trên Google Sheets:** `Code.gs` chỉ ghi vào các ô Input, không bao giờ ghi đè ô công thức; sau khi lưu gọi `SpreadsheetApp.flush()` đọc lại giá trị thực tế và gắn nhãn `CT tùy chỉnh` nếu khác công thức mặc định.
- **Sao chép tóm tắt & Dark/Light mode:** sao chép bảng tóm tắt gọn đẹp gửi nhóm chat, hỗ trợ chế độ dữ liệu mẫu khi chưa cấu hình URL backend.

---

## Hướng dẫn cài đặt Google Sheets & Apps Script (`Code.gs`)

### Bước 1: Dán `Code.gs` vào Google Apps Script
1. Mở file Google Sheets quản lý Phòng 1204 của bạn (các tab lịch sử cũ sẽ không bị ảnh hưởng).
2. Trên thanh menu chọn **Tiện ích mở rộng (Extensions) → Apps Script**.
3. Xóa mã mặc định trong `Code.gs`, dán toàn bộ nội dung file [`apps-script/Code.gs`](apps-script/Code.gs) vào và bấm **Lưu (Ctrl+S)**.

### Bước 2: Thêm `ADMIN_KEY` vào Script Properties
1. Trong Apps Script Editor, vào biểu tượng bánh răng **Cài đặt dự án (Project Settings)** ở cột trái.
2. Cuộn xuống mục **Thuộc tính tập lệnh (Script Properties)** → bấm **Thêm thuộc tính tập lệnh (Add script property)**.
3. Nhập:
   - **Property (Thuộc tính):** `ADMIN_KEY`
   - **Value (Giá trị):** mã bí mật quản lý của Khang (ví dụ: `Phong1204@Secret!`)
4. Bấm **Lưu thuộc tính tập lệnh (Save script properties)**.

> **Lưu ý bảo mật:** Không bao giờ ghi `ADMIN_KEY` vào mã nguồn frontend hay file `.env`.

### Bước 3: Chạy `initSheets()` để khởi tạo 3 tab chuẩn
1. Quay lại tab **Trình chỉnh sửa (Editor)**, ở thanh công cụ phía trên chọn hàm **`initSheets`** rồi bấm **Chạy (Run)**.
2. Cấp quyền truy cập cho script khi Google hỏi.
3. Quay lại Google Sheets kiểm tra 3 tab mới được tạo tự động:
   - `Du_lieu_thang` (đã nạp dữ liệu + công thức thật cho `Tháng 12/2026`, gồm giới hạn Date Picker `2026-12-01` → `2026-12-28`, ô `Ghi chú chung tháng` và hàng `Ghi chú riêng` cho 7 thành viên; tương thích ngược với block cũ chưa có 4 dòng mở rộng này)
   - `Lich_su_nuoc` (8 lượt lấy nước của Minh & Trọng trong tháng 12/2026)
   - `Audit_Log`

### Bước 4: Deploy Web App & lấy URL `/exec`
1. Trong Apps Script Editor, bấm **Triển khai (Deploy) → Tùy chọn triển khai mới (New deployment)**.
2. Chọn loại: **Ứng dụng web (Web app)**.
3. Cấu hình:
   - **Thực thi dưới danh nghĩa (Execute as):** `Tôi (Me)`
   - **Ai có quyền truy cập (Who has access):** `Bất kỳ ai (Anyone)`
4. Bấm **Triển khai (Deploy)** và sao chép đường dẫn **URL ứng dụng web** (kết thúc bằng `/exec`).

> Mỗi lần sửa `Code.gs`, hãy vào **Triển khai → Quản lý các bản triển khai → Chỉnh sửa → Phiên bản mới** để cập nhật mà giữ nguyên URL `/exec`.

---

## Chạy cục bộ & Deploy GitHub Pages

### 1. Chạy trên máy (Local)
```bash
npm install
cp .env.example .env
```
Mở file `.env` và gắn URL `/exec` vừa copy:
```env
VITE_APPS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
```
*(Nếu để trống `VITE_APPS_SCRIPT_URL`, ứng dụng tự động chạy ở **Chế độ dữ liệu mẫu** dùng `localStorage` để bạn dùng thử đầy đủ tính năng.)*

Khởi chạy dev server:
```bash
npm run dev
```

### 2. Deploy lên GitHub Pages
1. Push mã nguồn lên GitHub repository của bạn.
2. Vào **Settings → Secrets and variables → Actions → Variables** và thêm biến:
   - Name: `VITE_APPS_SCRIPT_URL`
   - Value: URL `/exec` của Apps Script Web App.
3. Vào **Settings → Pages → Build and deployment → Source** chọn **GitHub Actions**.
4. Workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) sẽ tự động build (`base: './'`) và publish mỗi khi push lên nhánh `main`.
