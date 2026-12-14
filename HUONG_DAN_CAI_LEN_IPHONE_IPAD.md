# HƯỚNG DẪN XUẤT FILE `.IPA` & CÀI LÊN IPHONE / IPAD (CÁCH B — KHÔNG CẦN MAC)

Thư mục `MinhThu_iOS_Client` đã được khởi tạo sẵn đầy đủ:
- **Kiến trúc Hybrid Shell (Cách B):** Tự động kết nối vào server `http://<IP_PC>:8444` nên mọi lần bạn sửa giao diện trên PC (`index.html`, `app.js`, `standby_screen.js`) thì iPhone/iPad **tự nhận giao diện mới ngay, không phải build lại `.ipa`**.
- **Đã tích hợp sẵn lõi phần cứng iOS Native:**
  - `MTMotionPlugin` (Swift `CoreMotion` `CMMotionManager` 60Hz trong `SceneDelegate.swift`) — giúp **Gyro 3D hoạt động mượt ngay cả qua HTTP `:8444`** mà không bị WebKit chặn!
  - `@capacitor/haptics` — rung **Taptic Engine** thật khi bấm nút.
  - `@capacitor-community/keep-awake` — giữ màn hình không tắt khi vào **Standby**.
  - `@capacitor/screen-orientation` & nút **📡 Đổi PC** ngay trên thanh đầu trang để chuyển qua lại giữa PC Nhà (LAN) và PC Công ty (Tailscale).

---

## BƯỚC 1: Đưa `MinhThu_iOS_Client` lên GitHub (miễn phí)
Bạn có thể dùng 1 trong 2 cách (trên máy này hiện chưa cài `git`, nên dùng cách A siêu nhanh trong trình duyệt):
- **Cách A (Kéo-thả trực tiếp trên web GitHub — không cần cài Git):**
  1. Tạo 1 repository mới trên GitHub (khuyên dùng **Public** hoặc Private đều được; nếu Private thì chỉ bấm chạy Actions khi cần vì runner macOS miễn phí giới hạn ~200 phút thực/tháng).
  2. Giải nén file **`D:\Downloads\MinhThu_iOS_Client_GitHub_Upload.zip`** ra 1 thư mục tạm, rồi vào GitHub repo → **uploading an existing file** → kéo toàn bộ nội dung bên trong thư mục đó (gồm cả thư mục ẩn `.github/`, `ios/`, `www/`, `package.json`, `capacitor.config.json`) rồi bấm **Commit changes**.
- **Cách B (Nếu cài Git trên PC):**
  ```powershell
  cd "D:\Downloads\MinhThu_3DMouseTouchpad_v2.9_HANDOFF_VE_NHA_20261201_1735 (1)\MinhThu_iOS_Client"
  git init
  git add .
  git commit -m "Init MinhThu iOS Client v2.9.7"
  git branch -M main
  git remote add origin https://github.com/<USER>/<REPO>.git
  git push -u origin main
  ```

---

## BƯỚC 2: Bấm Build `.ipa` tự động trên GitHub Actions
1. Mở repo trên GitHub → chọn tab **Actions**.
2. Ở cột trái bấm **`Build Unsigned IPA for iOS`** → bấm nút **`Run workflow`** → **`Run workflow`**.
3. Chờ khoảng 3–5 phút để máy ảo `macos-latest` biên dịch xong → kéo xuống mục **Artifacts** tải về **`MinhThu_Touchpad_iOS.zip`**, giải nén lấy file **`MinhThu_Touchpad_iOS.ipa`**.

---

## BƯỚC 3: Cài vào iPhone / iPad qua Sideloadly (trên máy Windows này)
*Ghi chú: Máy Windows hiện tại **đã có sẵn iTunes & Apple Mobile Device Support** nên chỉ cần cài Sideloadly là nạp được ngay.*
1. Tải và cài **Sideloadly** tại `https://sideloadly.io/`.
2. Cắm cáp USB nối iPhone/iPad với PC (bấm **Tin cậy / Trust** trên màn hình iPhone/iPad nếu được hỏi).
3. Mở **Sideloadly**:
   - Ô **IPA**: kéo thả `MinhThu_Touchpad_iOS.ipa`.
   - Ô **iDevice**: chọn iPhone hoặc iPad của bạn.
   - Ô **Apple ID**: nhập Apple ID miễn phí (khuyên dùng Apple ID phụ) rồi bấm **Start** (nhập mật khẩu + mã 2FA lần đầu).
4. **Trên iPhone / iPad (làm 1 lần đầu):**
   - **Cài đặt → Cài đặt chung → Quản lý VPN & Thiết bị** → chọn Apple ID vừa dùng → bấm **Tin cậy (Trust)**.
   - **Cài đặt → Quyền riêng tư & Bảo mật → Chế độ nhà phát triển (Developer Mode)** → Bật và khởi động lại máy.
5. **Chạy thử lần đầu:**
   - Đảm bảo **MinhThu 3D Mouse (PC server `:8444`)** đang chạy trên Windows (đã có CORS & `/api/ios-ping` sẵn).
   - Mở app **MinhThu Touchpad** trên iPhone/iPad → thử bấm **📳 Thử rung Taptic** & **🧭 Kiểm tra CoreMotion** → chạm **Mở** ở thẻ **PC Nhà (LAN)** (`192.168.1.6:8444`) hoặc nhập IP Tailscale PC công ty!

---

## LƯU Ý GIA HẠN 7 NGÀY
- Chứng chỉ Apple ID miễn phí hết hạn sau **7 ngày** (tối đa **3 app**/thiết bị).
- Trong Sideloadly (khay hệ thống Windows), bật **Wi-Fi Sideloading / Auto Refresh** để phần mềm tự gia hạn ngầm qua Wi-Fi mà không cần cắm lại dây USB.
