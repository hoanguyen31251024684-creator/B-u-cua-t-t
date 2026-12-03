# HƯỚNG DẪN GAME BẦU CUA TẾT

Game chạy hoàn toàn trên trình duyệt:

- **Màn hình chính** (laptop/TV) hiện mã QR, bàn cờ, nút PLAY và kết quả.
- **Mỗi người chơi** quét mã QR bằng điện thoại để vào bàn. Không cần cài app, không cần đăng ký.
- **1 nhà cái + 1 đến 4 con bạc**, dùng tiền ảo.

Có 2 cách chạy game:

| Cách | Khi nào dùng | Độ khó |
|---|---|---|
| **A. Chạy trên laptop** | Mọi người ngồi cùng chỗ, dùng **chung một mạng Wi-Fi** | Dễ, 5 phút |
| **B. Đưa lên mạng (Render)** | Có người chơi **từ xa**, ở mạng khác hoặc dùng 4G | Khoảng 15 phút, làm một lần |

---

## Phần 1. Chuẩn bị (làm một lần)

1. Cài **Node.js** bản LTS từ trang https://nodejs.org → bấm nút tải bản "LTS" → cài như phần mềm bình thường (cứ bấm Next).
2. Giải nén file `game-bau-cua-tet.zip` ra một thư mục, ví dụ `Desktop\game-bau-cua-tet`.

---

## Phần 2. Cách A — Chạy trên laptop (cùng Wi-Fi)

1. Mở thư mục `game-bau-cua-tet` vừa giải nén.
2. Mở cửa sổ lệnh **ngay trong thư mục đó**:
   - **Windows:** bấm vào thanh địa chỉ của thư mục, gõ `cmd`, rồi nhấn Enter.
   - **macOS:** chuột phải vào thư mục → *New Terminal at Folder* (Terminal mới tại thư mục).
3. Gõ lệnh sau rồi nhấn Enter (chỉ cần làm **lần đầu**):
   ```
   npm install
   ```
4. Gõ lệnh sau để bật game:
   ```
   npm start
   ```
   Màn hình sẽ hiện dòng `Game Bầu Cua Tết đang chạy!`.
   - Nếu Windows hỏi *"Allow access"* (tường lửa) → chọn **Allow / Cho phép**, nếu không điện thoại sẽ không vào được.
5. Trên laptop, mở trình duyệt (Chrome/Edge) vào địa chỉ **http://localhost:3000**. Bấm phím **F11** để xem toàn màn hình (cắm TV nếu muốn).
6. Điện thoại kết nối **cùng Wi-Fi** với laptop, mở camera và quét mã QR trên màn hình.

> Tắt game: quay lại cửa sổ lệnh và nhấn `Ctrl + C`. Lần sau chỉ cần làm lại bước 4 và 5.

---

## Phần 3. Cách B — Đưa game lên mạng để chơi từ xa (miễn phí, dùng Render)

### Bước 1: Đưa mã nguồn lên GitHub
1. Tạo tài khoản tại https://github.com (miễn phí).
2. Bấm **New repository** (kho mã mới) → đặt tên `bau-cua-tet` → chọn **Public** hoặc **Private** → bấm **Create repository**.
3. Trong trang repo vừa tạo, bấm **uploading an existing file**. Kéo thả **toàn bộ nội dung bên trong** thư mục `game-bau-cua-tet` vào:
   - Gồm: `public`, `test`, `game.js`, `server.js`, `package.json`, `package-lock.json`, `render.yaml`, `HUONG-DAN.md`.
   - **Không** kéo thư mục `node_modules` lên (nếu có).
4. Bấm **Commit changes** (lưu thay đổi).

### Bước 2: Tạo máy chủ trên Render
1. Vào https://render.com → **Get Started** → đăng nhập bằng tài khoản GitHub.
2. Bấm **New +** → **Web Service** → chọn repo `bau-cua-tet`.
3. Điền như sau:
   - **Language / Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** **Free**
4. Bấm **Create Web Service** (hoặc **Deploy**). Chờ 2–5 phút đến khi trạng thái hiện **Live**.
5. Render cấp cho bạn một địa chỉ dạng `https://bau-cua-tet-xxxx.onrender.com`. **Mở địa chỉ này trên màn hình chính.** Mã QR hiện ra sẽ tự trỏ đúng địa chỉ này, người chơi ở đâu cũng quét vào được.

### Lưu ý về gói miễn phí của Render
- Máy chủ **tự "ngủ"** khi không có ai dùng khoảng 15 phút. Lần mở tiếp theo phải **chờ khoảng 1 phút** để nó thức dậy. Vì vậy hãy mở màn hình chính trước giờ chơi vài phút.
- Trong lúc đang chơi, game luôn trao đổi dữ liệu nên máy chủ không ngủ.
- Nếu máy chủ khởi động lại (ngủ dậy hoặc Render cập nhật), ván đang chơi sẽ mất. Màn hình chính sẽ tự tạo bàn mới với mã QR mới; mọi người quét lại để vào.

---

## Phần 4. Cách chơi

1. **Màn hình chính** mở game → hiện mã QR và mã bàn (4 số).
2. **Mỗi người quét QR** bằng điện thoại, sau đó:
   - Gõ **biệt danh** (tối đa 10 ký tự, không trùng người khác).
   - Chọn vai trò **Con bạc** hoặc **Nhà cái**. Bàn chỉ có 1 nhà cái và tối đa 4 con bạc.
   - Nhập **vốn ban đầu**, hoặc bấm nhanh 100.000 / 300.000 / 500.000.
   - Bấm **Vào bàn**.
3. Khi có 1 nhà cái và ít nhất 1 con bạc, bấm **Bắt đầu ván** trên màn hình chính.
4. **Con bạc lần lượt** (theo thứ tự vào bàn) chọn 1 trong 6 con (Bầu, Cua, Tôm, Cá, Gà, Nai) và số tiền cược, rồi bấm **Chốt cược**.
   - Tiền cược tối đa bằng số vốn đang có.
   - Lựa chọn của con bạc **hiện công khai** trên màn hình chính và trên điện thoại người khác.
5. Sau khi mọi con bạc chọn xong, **nhà cái** chọn 1 con trên điện thoại (không đặt tiền) và bấm **Chốt lựa chọn**.
   - Lựa chọn của nhà cái được **giấu** cho đến khi bấm PLAY.
   - Nhà cái vẫn đổi được lựa chọn trước khi bấm PLAY.
6. Bấm **PLAY** trên màn hình chính → bàn cờ lắc → **1 con vật** xuất hiện ngẫu nhiên.
7. **Tính tiền** (tỷ lệ 1 ăn 1 theo tiền cược):

   | Con bạc | Nhà cái | Kết quả |
   |---|---|---|
   | Đúng | Sai | Nhà cái trả con bạc tiền cược |
   | Sai | Đúng | Con bạc trả nhà cái tiền cược |
   | Chọn trùng con với nhà cái | (đúng hay sai đều vậy) | Không ai trả ai |
   | Sai | Sai (khác con) | Không ai trả ai |

8. Bấm **Ván tiếp theo** để chơi tiếp. Người mới chỉ vào được **giữa hai ván**, tức là lúc đang hiện kết quả.

### Khi nào game kết thúc
- **Con bạc hết vốn** → bị loại.
- **Nhà cái phá sản** (hết tiền, hoặc không đủ tiền trả) → nhà cái trả hết số còn lại, **chia cho những người thắng theo tỷ lệ tiền cược** → game kết thúc. **Con bạc nhiều tiền nhất** là người chiến thắng.
- **Tất cả con bạc bị loại** → game kết thúc, **nhà cái chiến thắng**.

Sau đó bấm **Xem người chiến thắng** → màn hình chúc mừng. Bấm **Chơi game mới** để chơi lại với cùng mã QR: điện thoại của mọi người tự quay về màn hình vào bàn.

---

## Phần 5. Gặp sự cố?

| Tình huống | Cách xử lý |
|---|---|
| **Mất mạng / lỡ tắt trình duyệt** | Kết nối mạng lại và **quét lại mã QR bằng chính điện thoại đó, đúng trình duyệt cũ**. Game nhận ra bạn và giữ nguyên tên, vai trò, số tiền. |
| **Con bạc mất mạng đúng lượt của mình** | Màn hình chính hiện nút **"Bỏ qua lượt"**. Người đó không cược ván này. |
| **Có người mất kết nối hẳn, chiếm chỗ** | Giữa hai ván, màn hình chính hiện nút **"Xoá"** cạnh người đó. |
| **Lỡ tải lại trang màn hình chính** | Không sao: game tự mở lại đúng bàn đang chơi. |
| **Điện thoại quét QR không vào được (Cách A)** | Kiểm tra điện thoại và laptop **cùng Wi-Fi**. Cho phép Node.js qua tường lửa. Một số Wi-Fi công cộng chặn các máy nói chuyện với nhau: dùng điểm phát Wi-Fi từ điện thoại hoặc chuyển sang Cách B. |
| **Muốn mã QR trỏ tới địa chỉ cụ thể** | Đặt biến môi trường `PUBLIC_URL`, ví dụ `PUBLIC_URL=https://ten-cua-ban.onrender.com`. |
| **Kiểm tra luật chơi** | Chạy `npm test`. Bộ kiểm thử sẽ chạy tự động các trường hợp tính tiền. |

---

## Phần 6. Quyền riêng tư và bản quyền
- Game **không thu thập** tên thật, email hay thông tin cá nhân.
  - Biệt danh và số tiền chỉ nằm trong bộ nhớ máy chủ khi đang chơi, mất khi tắt máy chủ. Bàn bỏ trống quá 12 tiếng cũng tự xoá.
  - Điện thoại chỉ lưu **một mã ngẫu nhiên** để nhận ra bạn khi vào lại.
- **Không có âm thanh.**
- Hình 6 con vật là hình nhóm cung cấp. Hoa đào, hoa mai, bánh chưng, bánh tét, bao lì xì được vẽ riêng cho game.
- Font chữ Baloo 2 và Be Vietnam Pro là font miễn phí của Google Fonts.

---

## Cấu trúc thư mục (cho người sửa code)
```
server.js        Máy chủ web + đồng bộ thời gian thực (Socket.IO), tạo mã QR
game.js          Toàn bộ luật chơi và tính tiền
public/
  index.html     Màn hình chính (host.js)
  play.html      Trang điện thoại (play.js)
  style.css      Màu sắc, giao diện
  common.js      Dữ liệu dùng chung (6 con vật, định dạng tiền)
  img/           Hình con vật và họa tiết Tết
test/            Kiểm thử luật chơi (npm test)
render.yaml      Cấu hình triển khai Render
```
