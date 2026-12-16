![vberAI · Cocos Creator MCP](docs/images/cocos-mcp.png)

<div align="center">

[简体中文](README.md) · [English](README.EN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Português](README.pt.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · **Tiếng Việt**

</div>

# Điều khiển Cocos Creator bằng trợ lý AI

vberAI Cocos MCP kết nối trợ lý với dự án đang mở để kiểm tra cảnh, dựng giao diện, quản lý prefab và chỉnh sửa hoạt ảnh. Mọi công cụ đều dùng được ngoại tuyến. Chọn “Mở vberAI” để mở vberAI Studio trong trình duyệt mặc định.

**Cocos Creator 3.8+** · **16 công cụ · 226 thao tác · 8 chủ đề tra cứu**

Trên macOS, chúng tôi đã kiểm tra cả hai cách nhập và 16 công cụ trong Creator 3.8.6. Với 3.8.1, chúng tôi đã kiểm tra việc nạp và kết nối MCP trong môi trường tích hợp. Các bản vá khác chưa được kiểm tra riêng.

[Danh mục công cụ](docs/tools.md) · [vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)

## Các plugin MCP khác của vberAI

| Kho mã GitHub | Phiên bản engine | Cách cài đặt |
| --- | --- | --- |
| [Cocos Creator 2.x ↗](https://github.com/DaxianLee/cocos2x-mcp-server) | 2.4.x | Đóng Creator, sao chép thư mục `cocos2x-mcp-server` đã giải nén vào `packages/` của dự án rồi mở lại dự án. |
| [Unity ↗](https://github.com/DaxianLee/unity-mcp-server) | 2022.3 LTS / Unity 6 | Trong **Package Manager → +**, chọn **Add / Install package from tarball** rồi chọn tệp `.tgz` mà không giải nén. |
| [Godot ↗](https://github.com/DaxianLee/godot-mcp) | 4.5+ | Sao chép `addons/godot_mcp` vào cùng đường dẫn trong dự án rồi bật plugin trong **Thiết lập dự án → Plugin**. |

## vberAI Studio · Một sảnh game, hai thế giới

Muốn đổi chủ đề mà vẫn giữ vị trí các nút? Nhập PSD, thiết kế Figma hoặc prefab Cocos vào **vberAI Studio** rồi dùng AI vẽ lại nền, biểu tượng và nút.

| Bản gốc · Ai Cập cổ đại | Qua Studio · Đảo nhiệt đới |
| :---: | :---: |
| [![Bản gốc · Ai Cập cổ đại](static/studio/lobby-original.webp)](https://www.vberai.com/zh-CN/studio) | [![Qua Studio · Đảo nhiệt đới](static/studio/lobby-tropical.webp)](https://www.vberai.com/zh-CN/studio) |

**[Thử vberAI Studio với giao diện game của bạn ↗](https://www.vberai.com/zh-CN/studio)**

1. **Sáng tạo trong Studio**　Chỉnh từng lớp, tách nền sprite, tạo hoạt ảnh theo khung hình, giọng nói và hiệu ứng âm thanh. Xuất cảnh, prefab và hình ảnh cho Cocos.
2. **Kiểm tra trong Creator**　Nhờ Cocos MCP kiểm tra nút, tham chiếu tài nguyên và sự kiện nhấp. Bạn có thể đưa prefab trở lại Studio để chỉnh sửa tiếp.

> Kiểm tra sự kiện nhấp của nút Vào phòng và Tạo phòng, liệt kê tham chiếu bị thiếu rồi chụp màn hình sảnh đang chạy.

[Khám phá vberAI cho Cocos, Unity và Godot ↗](https://vberai.com/)

## Bắt đầu nhanh

**Cài đặt ngoại tuyến**

Tải ZIP cho hệ điều hành của bạn từ [GitHub Releases](https://github.com/DaxianLee/cocos-mcp-server/releases) hoặc tạo bằng `npm run package` bên dưới. Gói đã có đủ thư viện chạy, không cần npm hay tập lệnh cài đặt.

| OS | ZIP · v1.8.7 |
| --- | --- |
| Windows | `cocos-mcp-server-1.8.7-windows.zip` |
| Linux | `cocos-mcp-server-1.8.7-linux.zip` |
| macOS | `cocos-mcp-server-1.8.7-macos.zip` |
| Đa nền tảng | `cocos-mcp-server-1.8.7-universal.zip` |

1. Mở dự án trong Dashboard rồi chọn **Extension → Extension Manager**.
   - **Nhập thư mục.** Giải nén ZIP vào một thư mục riêng. Nhấn mũi tên cạnh Import ở góc trên bên trái, chọn **Import Extension Folder** rồi chọn thư mục chứa trực tiếp `package.json`.
   - **Nhập ZIP trực tiếp.** Nhấn Import và chọn ZIP gốc. Với giao diện cũ, dùng **Project → +**.
2. Bật **vberAI · Cocos MCP** trong **Installed Extensions**. Sao lưu phiên bản cũ trước khi xác nhận cài đặt lại.

Theo mặc định, khi mở bảng điều khiển, tiện ích sẽ kiểm tra phiên bản trên vberAI và yêu cầu nhật ký thay đổi theo ngôn ngữ giao diện nếu có bản mới. Tiện ích không gửi tài khoản, mã thiết bị hay nội dung dự án. Trong thẻ máy chủ, bạn có thể tắt kiểm tra tự động hoặc kiểm tra thủ công. Trang tải xuống chỉ mở khi bạn nhấp vào. MCP vẫn hoạt động ngoại tuyến.

Chụp riêng màn hình trò chơi cần Chrome, Chromium hoặc Edge. Nếu Node trong Creator thấp hơn 18, hãy thêm Node.js 18+ vào PATH.

<details>
<summary><strong>Cài từ mã nguồn và đóng gói</strong></summary>

Cài [Node.js LTS](https://nodejs.org/en/download) kèm [npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/) và [Git](https://git-scm.com/downloads). Mở lại cửa sổ dòng lệnh, kiểm tra phiên bản và chạy các lệnh từ **thư mục riêng dành cho mã nguồn**.

Chọn .msi cho Windows, .pkg cho macOS hoặc hướng dẫn cho bản phân phối Linux của bạn.

```bash
node --version
npm --version
git --version

git clone https://github.com/DaxianLee/cocos-mcp-server.git
cd cocos-mcp-server
npm ci
npm run build
npm run package
```

Dùng `npm ci` để cài các phiên bản đã khóa hoặc `npm install` để thêm hay cập nhật thư viện.

Chạy `npm run package` trong thư mục tiện ích để tạo bốn ZIP và mã kiểm tra SHA-256 trong `releases/`, hoặc chọn từng nền tảng.

- [Windows](scripts/package-windows.ps1) · `npm run package:windows`
- [Linux](scripts/package-linux.sh) · `npm run package:linux`
- [macOS](scripts/package-macos.sh) · `npm run package:macos`
- Đa nền tảng · `npm run package:universal`

Sau khi đóng gói, chạy `npm run test:packages` để kiểm tra ZIP, cài đặt và bảo vệ bản cũ.

</details>

1. Bật tiện ích trong trình quản lý phần mở rộng rồi mở bảng **vberAI · Cocos MCP**.
   - **Khởi động máy chủ** → `http://127.0.0.1:3000/mcp`. Nếu cổng đang được sử dụng, hãy dùng địa chỉ hiển thị trên bảng.
   - **Cấu hình nhanh** → Cursor, Windsurf, Trae CN, VS Code, Kiro, Qoder, Devin, Codex CLI.
2. **Cấu hình thủ công (Claude CLI + Gemini CLI)** → Claude CLI, Gemini CLI.

Cấu hình tự động chỉ quản lý các mục do dự án này tạo và chưa bị chỉnh sửa. Các mục cũ hoặc đã sửa thủ công vẫn được giữ lại. Kiểm tra địa chỉ hoặc thêm mục mới với tên dự án được đề xuất trong bảng điều khiển.

Nếu `settings/tool-manager.json` không hợp lệ, mọi công cụ sẽ bị tắt. Hãy chọn lại các công cụ cần dùng. Lần lưu đầu tiên sẽ tạo bản sao `.bak` của tệp gốc trong cùng thư mục.

<details>
<summary>Streamable HTTP · Cursor JSON / Codex TOML</summary>

```json
{
  "mcpServers": {
    "cocos-creator": {
      "url": "http://127.0.0.1:3000/mcp"
    }
  }
}
```

```toml
[mcp_servers.cocos-creator]
url = "http://127.0.0.1:3000/mcp"
```

</details>

Mở một cảnh và thử yêu cầu chỉ đọc sau.

> Dùng cocos_scene để đọc cấu trúc cảnh hiện tại. Liệt kê đường dẫn của mọi nút dưới Canvas có thành phần Button. Giữ nguyên cảnh.

<p align="center">
  <img src="docs/images/panel-en.png" alt="vberAI · Cocos MCP" width="650">
</p>

## Kết nối và an toàn

Theo mặc định, máy chủ chỉ nhận kết nối cục bộ. Chế độ LAN không xác thực máy khách. Chỉ bật chế độ này trên mạng đáng tin cậy. Một số thao tác tự động lưu cảnh. Hãy sao lưu dự án trước khi chỉnh sửa. Ứng dụng AI có thể cần Internet.

- MCP → `http://127.0.0.1:3000/mcp`
- HTTP → `http://127.0.0.1:3000/health`
- [Danh mục công cụ](docs/tools.md) → `tools/list` · `cocos_knowledge` · `cocos_validate`

## Cùng nhau học hỏi

Tôi là Aaron (李大仙). Hãy quét mã WeChat hoặc gửi email để chia sẻ cách bạn dùng AI trong Cocos.

[**Aaron@vberai.com**](mailto:Aaron@vberai.com) · [Xem thẻ liên hệ](docs/images/contact-en.png)

<img src="static/contact/wechat.jpg" width="264" alt="WeChat · Aaron (李大仙)">

## Giấy phép

Bạn có thể học tập, trao đổi và sửa mã nguồn cho mục đích cá nhân. Không được sử dụng mã nguồn hoặc mã phái sinh cho mục đích thương mại hay bán lại.

[vberAI Studio](https://www.vberai.com/zh-CN/studio) · [GitHub Issues](https://github.com/DaxianLee/cocos-mcp-server/issues)
