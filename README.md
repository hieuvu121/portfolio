# Portfolio 3D (Vite + Three.js)

Căn phòng 3D xuất từ Blender, hai màn hình là trang HTML thật. Bấm vào màn hình rời hoặc laptop để zoom vào.

## 1. Cần cài

- **Node.js** bản LTS từ nodejs.org (Vite 8 cần Node 20.19 trở lên hoặc 22.12 trở lên)
- **VS Code** để sửa code

## 2. Chạy thử

Mở Terminal trong thư mục này (trong VS Code: Terminal > New Terminal), rồi chạy:

```bash
npm install
npm run dev
```

Mở địa chỉ hiện trong terminal, thường là http://localhost:5173.
Dự án có sẵn một model mẫu ở `public/models/room.glb` nên chạy được ngay cả khi bạn chưa xuất file từ Blender.

## 3. Thay bằng model Blender của bạn

1. Trong Blender: **File > Export > glTF 2.0 (.glb/.gltf)**
2. Thiết lập ở cột bên phải:
   - **Format**: glTF Binary (.glb)
   - **Include**: chọn Visible Objects. Không cần tick Cameras hay Punctual Lights, code tự bỏ qua
   - **Transform**: giữ **+Y Up** được bật
   - **Data > Mesh**: bật **Apply Modifiers** (giữ các cạnh bo tròn)
   - **Compression** (tùy chọn): bật để file nhẹ hơn, code đã hỗ trợ sẵn
3. Lưu đè lên `public/models/room.glb` rồi tải lại trang.

Code dựa vào tên đối tượng trong Blender, nên **giữ đúng các tên này**:

| Tên trong Blender | Vai trò |
|---|---|
| `Screen_Monitor` | Mặt phẳng màn hình rời, trang Showcase hiện ở đây |
| `Screen_Laptop` | Mặt phẳng màn hình laptop, trang About Me hiện ở đây |
| `Floor` | Sàn, trên web chỉ còn hiện bóng đổ |
| `Monitor`, `Laptop` | Vật cha. Bấm vào bất kỳ phần nào của chúng cũng sẽ zoom vào màn hình tương ứng |

## 4. Sửa nội dung và giao diện

| File | Sửa gì |
|---|---|
| `index.html` | Nội dung hai màn hình: tên, chức danh, các link, phần giới thiệu (viết vào trong `<div class="doc">`) |
| `src/style.css` | Màu sắc, font, bố cục của trang và của hai màn hình |
| `src/screens.js` | Hành vi trên màn hình: link, đồng hồ |
| `src/config.js` | Đường dẫn model, kích thước màn hình, góc camera, độ sáng đèn, chữ gợi ý |
| `src/main.js` | Phần 3D: load model, gắn màn hình, camera, zoom. Ít khi cần sửa |

Mỗi khi lưu file, trang ở localhost tự tải lại.

## 5. Đưa lên mạng

```bash
npm run build
```

Kết quả nằm trong thư mục `dist/`. Hai cách đơn giản:

- **Vercel**: đẩy code lên GitHub, vào vercel.com > Add New > Project, chọn repo rồi Deploy. Vercel tự nhận ra dự án Vite.
- **Netlify**: kéo thả thư mục `dist` vào app.netlify.com/drop.

## 6. Gỡ lỗi nhanh

- **Hiện chữ "Couldn't load the 3D scene"**: file `.glb` sai tên hoặc sai chỗ. Phải là `public/models/room.glb`.
- **Màn hình không hiện hoặc bị lệch**: mở DevTools (F12) > Console để xem cảnh báo. Thường do sai tên `Screen_...` hoặc tỉ lệ màn hình trong Blender khác với `width/height` trong `config.js`.
- **Cảnh quá tối hoặc quá sáng**: chỉnh mục `lights` trong `config.js`.
- **Sau khi bake ánh sáng trong Blender**: giảm mạnh hoặc tắt bớt đèn trong `config.js`, vì ánh sáng đã nằm sẵn trong texture.
# portfolio
