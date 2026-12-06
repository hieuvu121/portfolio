# Portfolio 3D (Vite + Three.js + TypeScript)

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
| `Screen_Monitor` | Mặt phẳng màn hình rời: desktop với Finder, Terminal, Activity Monitor |
| `Screen_Laptop` | Mặt phẳng màn hình laptop: Notes, Contacts, Photos, Music |
| `Floor` | Sàn, trên web chỉ còn hiện bóng đổ |
| `Monitor`, `Laptop` | Vật cha. Bấm vào bất kỳ phần nào của chúng cũng sẽ zoom vào màn hình tương ứng |

## 4. Sửa nội dung và giao diện

| File | Sửa gì |
|---|---|
| `src/content.ts` | **Toàn bộ nội dung**: thông tin cá nhân, liên hệ, học vấn, skills, Experience, Projects, Notes, Music, Photos. Chỗ nào còn thiếu có ghi `TODO` |
| `src/data/activity.ts` | Số liệu GitHub / LeetCode cho Activity Monitor (đang là dữ liệu mẫu, `sample: true`) |
| `src/fs.ts` | Cây thư mục ảo mà Finder và Terminal dùng chung (sinh từ `content.ts`) |
| `src/apps/*.ts` | Từng app: Finder, Terminal, Activity Monitor, Contacts, Photos, Music |
| `src/windows.ts` | Danh sách app trên mỗi màn hình, vị trí cửa sổ ban đầu, dock, kéo / đổi kích thước cửa sổ |
| `src/style.css` | Màu sắc, font, bố cục chung của trang và hai màn hình |
| `src/config.ts` | Đường dẫn model, kích thước màn hình, góc camera, độ sáng đèn, chữ gợi ý |
| `src/main.ts` | Phần 3D: load model, gắn màn hình, camera, zoom. Ít khi cần sửa |

Kiểm tra kiểu TypeScript: `npm run typecheck` (lệnh `npm run build` cũng tự kiểm tra trước khi build).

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
- **Màn hình không hiện hoặc bị lệch**: mở DevTools (F12) > Console để xem cảnh báo. Thường do sai tên `Screen_...` hoặc tỉ lệ màn hình trong Blender khác với `width/height` trong `config.ts`.
- **Cảnh quá tối hoặc quá sáng**: chỉnh mục `lights` trong `config.ts`.
- **Sau khi bake ánh sáng trong Blender**: giảm mạnh hoặc tắt bớt đèn trong `config.ts`, vì ánh sáng đã nằm sẵn trong texture.
# portfolio
