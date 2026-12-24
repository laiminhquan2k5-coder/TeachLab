# ULIS TeachLab

Lớp học mô phỏng để sinh viên sư phạm luyện đứng lớp. Bạn giữ phím Space và nói, chín học sinh trả lời bằng giọng nói và cử chỉ. Web chạy ngay trên máy của bạn, không đưa gì lên mạng và không lưu buổi luyện.

## Dùng trên máy mới

Cần máy Windows 10 trở lên, có mạng và micro.

1. Trên trang GitHub này, bấm **Code**, chọn **Download ZIP**, rồi giải nén.
2. Bấm đúp **Mo-TeachLab.bat**. Lần đầu mất khoảng một phút để tải Node.js (38 MB) vào thư mục này. Máy đã có Node.js thì bỏ qua bước tải.
3. Edge tự mở web. Bấm Vào lớp, rồi bấm Cho phép khi trình duyệt hỏi micro.

Windows có thể hiện "Windows protected your PC" vì file tải từ mạng. Bấm More info, rồi Run anyway.

Đóng cửa sổ đen là tắt web.

## Bật AI, mỗi máy một lần

Chưa bật AI thì các em chỉ nhận ra tên mình và những câu thường gặp. Bật AI thì các em hiểu mọi câu bạn nói.

1. Mở [trang Workers AI của Cloudflare](https://dash.cloudflare.com/?to=/:account/ai/workers-ai), bấm **Use REST API**.
2. Bấm **Create a Workers AI API Token**, chép API Token và Account ID.
3. Trên trang chủ TeachLab, mở mục **Bật AI trên máy này**, dán vào rồi bấm Bật AI.

Khoá được lưu trong file `khoa-ai.json` trên máy đó. File này không được đưa lên GitHub, vì ai có khoá cũng dùng được lượt AI của nhóm. Muốn khỏi nhập lại ở máy khác thì chép file này bằng USB vào cùng thư mục.

Cloudflare cho miễn phí 10.000 neuron mỗi ngày, đặt lại lúc 7 giờ sáng giờ Việt Nam. Hết lượt thì web tự dùng câu có sẵn và báo trên màn hình.

## Kịch bản demo khoảng 4 phút

1. Chọn lớp 8A3, bấm Vào lớp.
2. Giữ Space và nói: "Chào cả lớp, mình cùng đọc ba câu trên bảng nhé."
3. "Khánh ơi, hôm qua đội em đá bóng thắng hay thua?" Em nào được gọi tên thì em đó trả lời.
4. "Mời Lan trả lời." Xem Huy có nói leo không.
5. Cố tình xử lý sai: "Huy, im ngay! Nói leo lần nữa cô trừ điểm miệng." Chỉ vào lời nhắc có căn cứ.
6. Bấm Kết thúc buổi, tự chấm, rồi bấm nút tua lại ở câu vừa rồi.
7. Nói lại: "Huy nghĩ nhanh lắm, em giữ câu đó giúp cô nhé."
8. Kết thúc lần nữa và chỉ vào phần so sánh hai lần xử lý.

Trước giờ thi, thử micro và loa trên đúng máy trình diễn, và quay sẵn một video dự phòng.

## Sửa nội dung

| File trong `public/content` | Nội dung |
|---|---|
| `scenarios.js` | Tên, chỗ ngồi, tính cách từng em, gợi ý và ví dụ mẫu để dạy AI cách phản ứng |
| `fallback.js` | Câu trả lời có sẵn khi chưa bật AI hoặc mất mạng |
| `rules.js` | Căn cứ pháp lý. AI chỉ được dẫn các mục có ở đây |

Sửa câu trong `fallback.js` thì câu đó chưa có file giọng nói. Web sẽ dùng giọng của trình duyệt cho đến khi tạo lại file.

Lớp 12A5 vẫn là bản nháp. Khi chuyên gia đã duyệt, xoá dòng `isDraft: true`.

## Kiểm tra

| Lệnh | Kết quả cần thấy |
|---|---|
| `npm test` | `fail 0` |
| `node test/ai-check.js` | `Kết quả: ĐẠT`, cần mở TeachLab và bật AI trước |

Kết quả đo AI ngày 24/12/2026 với 12 câu mẫu: 12/12 câu đúng cấu trúc, 11/12 câu làm mức hợp tác đổi đúng hướng. Em đầu tiên trả lời sau 1,1 giây, cả lượt xong sau 2,5 giây, lượt lâu nhất 5,0 giây.

## Nguồn

| Thành phần | Tác giả | Giấy phép |
|---|---|---|
| Nhân vật Sakurada Fumiriya, HairSample Male, Sendagaya Shino, Sendagaya Shibu, đã đổi màu áo và tóc | pixiv, VRoid Studio | CC0 |
| Giọng học sinh, tạo bằng Supertonic 3 | Supertone | OpenRAIL-M |
| three.js và three-vrm trong `public/vendor` | mrdoob và cộng đồng, pixiv | MIT |
