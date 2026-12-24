# Web xếp chỗ ngồi bốc thăm

Next.js 14 (Pages Router) + Neon Postgres + Tailwind CSS. Deploy trên Vercel.

## 1. Tạo database Neon

1. Vào https://neon.tech, tạo project mới (Postgres).
2. Mở SQL Editor, chạy toàn bộ nội dung file `schema.sql` trong repo này.
3. Copy connection string dạng:
   `postgresql://user:password@ep-xxxx.neon.tech/dbname?sslmode=require`

## 2. Chạy local

```bash
npm install
cp .env.example .env.local   # rồi dán DATABASE_URL vào
npm run dev
```

Mở http://localhost:3000 → đây là **trang chỉ xem** (dành cho người ngoài/khán giả).
Mở http://localhost:3000/control → đây là **trang điều khiển** (dành cho người vận hành, nhập dữ liệu và xếp chỗ).

## 3. Deploy lên Vercel

1. Push code này lên GitHub.
2. Vào https://vercel.com → New Project → chọn repo.
3. Ở phần Environment Variables, thêm:
   - `DATABASE_URL` = connection string Neon ở bước 1.
4. Deploy.
5. Sau khi deploy, tên miền gốc (vd. `https://ten-du-an.vercel.app`) là **trang chỉ xem**; thêm `/control` vào cuối (vd. `https://ten-du-an.vercel.app/control`) để vào **trang điều khiển**.

## Cách dùng

Truy cập **`/control`** để thao tác:

### Mục 1 — Nhập dữ liệu
- **Sơ đồ vị trí chỗ ngồi**: file .xlsx hoặc .csv, mở Excel, gõ số thứ tự chỗ ngồi vào đúng ô tương ứng với vị trí thật (hàng/cột trong sheet = hàng/cột hiển thị trên web). Ô trống = không có chỗ ngồi (lối đi, khoảng trống...).
- **Thứ tự bốc**: file .xlsx hoặc .csv, cột A = số thứ tự bốc, cột B = tên người. Có thể có hoặc không có dòng tiêu đề (dòng nào cột A không phải số sẽ tự động bị bỏ qua). File CSV cần lưu mã hóa UTF-8 để không lỗi tiếng Việt; dấu phân cách `,` `;` hoặc tab đều được nhận tự động.
- Mỗi ô nhập file có nút **Lưu** riêng: chỉ lưu dữ liệu của ô đó vào database, không ảnh hưởng ô còn lại. Sau khi lưu, **Mục 2 được đặt lại** về trạng thái ban đầu.
- **Hoán đổi số ghế**: nhập số của 2 ô trên sơ đồ rồi bấm Hoán đổi, 2 ô sẽ đổi số cho nhau (báo lỗi nếu số không tồn tại hoặc 2 số trùng nhau). Không làm mất trạng thái xếp chỗ ở Mục 2; tên người đã xếp đi theo số ghế.
- **🔀 Xáo trộn số ghế**: xáo trộn ngẫu nhiên số của tất cả các ô trên sơ đồ (vị trí ô giữ nguyên, chỉ đổi số). Tên người đã xếp đi theo số ghế nên sẽ chuyển sang vị trí mới.
- **Reset**: đặt lại trạng thái xếp chỗ (Mục 2) về ban đầu, giữ nguyên sơ đồ chỗ và thứ tự bốc đã lưu.
- **Kiểm tra điều kiện bắt đầu**: kiểm tra cả 2 ô đã được lưu vào database chưa. Nếu đủ sẽ báo đã sẵn sàng; nếu thiếu sẽ báo rõ đang thiếu ô nào.

### Mục 2 — Xếp chỗ
- Cột bên trái hiển thị sơ đồ chỗ ngồi theo đúng tọa độ đã nhập; ô nào đã có người sẽ hiển thị tên.
- Cột bên phải là danh sách tên theo thứ tự bốc. Người chưa xử lý nằm trên cùng, người đã xử lý (đã gán chỗ hoặc bị bỏ qua) sẽ tự động dồn xuống cuối danh sách.
- Bấm vào tên → popup nhập số chỗ:
  - **Lưu**: gán người đó vào đúng ô có số trùng khớp, đưa tên xuống cuối danh sách.
  - **Bỏ qua**: đưa tên xuống cuối danh sách ngay, không gán chỗ.
  - **Hủy**: đóng popup, không thay đổi gì.
- Bấm lại vào một tên đã xử lý để sửa lại số chỗ nếu nhập nhầm (popup sẽ hiện sẵn số cũ).
- **🔀 Xáo trộn danh sách bốc**: xáo trộn ngẫu nhiên thứ tự những người chưa bốc.
- **Ẩn/Hiện lượt bốc hiện tại / tiếp theo (trang xem)**: nút này nằm ở trang điều khiển nhưng chỉ tác động tới 2 ô "Lượt bốc hiện tại / Lượt bốc tiếp theo" ở **trang xem** (`/`) — trang điều khiển không hiển thị 2 ô đó.

### Mục 3 — Vòng quay
- Nhập nội dung các ô (mỗi dòng hoặc cách nhau dấu phẩy là một ô) ở ô bên cạnh vòng quay; tự lưu sau khi ngừng gõ.
- Bấm vào **giữa vòng quay** để quay. Kết quả do server chọn nên trang điều khiển và trang xem luôn thấy cùng một kết quả, vòng quay chạy đồng bộ theo giờ server.
- Quay xong, kết quả hiện ở giữa vòng quay (cả 2 trang). Trang điều khiển hiện thêm 2 nút: **Xóa** (xóa ô vừa trúng khỏi vòng quay) và **Bỏ qua** (giữ nguyên). Bấm 1 trong 2 nút thì bảng kết quả đóng để quay tiếp; chưa bấm thì chưa quay tiếp được.
- 2 nút dưới ô nhập: **Thêm người chưa có chỗ** (thêm số thứ tự bốc của những người chưa xếp hoặc đã bấm Bỏ qua) và **Thêm số ghế còn trống** (thêm số các ghế chưa có ai). Giá trị đã có trong ô nhập sẽ không bị thêm trùng.
- 3 nút bên cạnh ô nhập điều khiển màn hình xem (`/`): **Chỉ hiện vòng quay**, **Chỉ hiện chỗ ngồi**, **Hiện cả 2** (bảng chỗ ngồi tự co lại, vòng quay nằm góc phải bên dưới).
- Cần chạy phần `CREATE TABLE IF NOT EXISTS wheel ...` ở cuối `schema.sql` nếu database đã tạo từ trước.

### Chiếu qua OBS
Trang xem (`/`) có nền trang và khung chứa sơ đồ **trong suốt**, chỉ các ô ghế (và 2 ô lượt bốc nếu đang bật) có nền riêng. Trong OBS thêm **Browser Source** với URL trang xem; không cần tick thêm tùy chọn nào, chỉ cần để trống phần Custom CSS mặc định của OBS nếu có chỉnh nền.

## Cấu trúc dữ liệu

- `config` (bảng Postgres): lưu sơ đồ chỗ (`seats`) và thứ tự bốc gốc (`draw_order`).
- `state`: lưu trạng thái đang xếp chỗ hiện tại (`queue`, `assignments`) — đây là phần bị Reset tác động.
- `settings`: lưu các tùy chọn hiển thị dùng chung: `show_turn_boxes` (ẩn/hiện 2 ô lượt bốc ở trang xem) và `expand_seats` (bật/tắt hiệu ứng ô xếp chỗ lan ra che cả bàn; áp dụng cho cả 2 trang).

