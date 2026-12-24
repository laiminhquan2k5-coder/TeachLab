# ULIS TeachLab

Lớp học mô phỏng để sinh viên sư phạm luyện đứng lớp. Bạn giữ phím Space và nói, chín học sinh trả lời bằng giọng nói và cử chỉ. Web chạy ngay trên máy của bạn. Khi bật AI, lời bạn nói được gửi tới Cloudflare để tạo câu trả lời. Danh sách các buổi đã luyện chỉ lưu trong trình duyệt của máy đó.

## Dùng trên máy mới

Cần máy Windows 10 trở lên, có mạng và micro.

1. Trên trang GitHub này, bấm **Code**, chọn **Download ZIP**, rồi giải nén.
2. Bấm đúp **Mo-TeachLab.bat**. Lần đầu mất khoảng một phút để tải Node.js (38 MB) vào thư mục này. Máy đã có Node.js thì bỏ qua bước tải.
3. Edge tự mở web. Chọn một tình huống, bấm Vào lớp, rồi bấm Cho phép khi trình duyệt hỏi micro.

Windows có thể hiện "Windows protected your PC" vì file tải từ mạng. Bấm More info, rồi Run anyway.

Đóng cửa sổ đen là tắt web.

## Bật AI, mỗi máy một lần

Bật AI thì các em hiểu mọi câu bạn nói, và bạn luyện được đủ các tình huống. Chưa bật thì chỉ có bài Hình thành kiến thức mới và bài Học sinh tấn công giáo viên, các em chỉ nhận ra tên mình và những câu thường gặp.

1. Mở [trang Workers AI của Cloudflare](https://dash.cloudflare.com/?to=/:account/ai/workers-ai), bấm **Use REST API**.
2. Bấm **Create a Workers AI API Token**, chép API Token và Account ID.
3. Trên trang chủ TeachLab, mở mục **Bật AI trên máy này**, dán vào rồi bấm Bật AI.

Khoá được lưu trong file `khoa-ai.json` trên máy đó. File này không được đưa lên GitHub, vì ai có khoá cũng dùng được lượt AI của nhóm. Muốn khỏi nhập lại ở máy khác thì chép file này bằng USB vào cùng thư mục.

Cloudflare cho miễn phí 10.000 neuron mỗi ngày, đặt lại lúc 7 giờ sáng giờ Việt Nam. Hết lượt thì web báo trên màn hình. Hai bài chạy được không cần AI sẽ tự dùng câu có sẵn.

## Tải bộ giọng, mỗi máy một lần

Các câu có sẵn đã kèm giọng nói. Câu do AI nghĩ ra cần bộ giọng để đọc ngay trên máy, mỗi em một giọng riêng.

Trên trang chủ, mở mục **Cài đặt máy này**, bấm **Tải bộ giọng, khoảng 400 MB**. Mất mạng giữa chừng thì bấm lại để tải tiếp. Bộ giọng nằm trong thư mục `giong-noi`, muốn khỏi tải lại ở máy khác thì chép thư mục này bằng USB vào cùng chỗ.

Chưa tải bộ giọng thì web dùng giọng tiếng Việt của trình duyệt. Edge thường có sẵn, máy nào không có thì chỉ hiện chữ.

## Các tình huống

| Nhóm | Tình huống |
|---|---|
| Giảng dạy | Khởi động, Hình thành kiến thức mới, Luyện tập, Vận dụng vào thực tế |
| Chủ nhiệm lớp | Sinh hoạt lớp, Hoạt động Đoàn, Đội, Hoạt động trải nghiệm, Hoạt động ngoại khoá |
| Khẩn cấp | Học sinh tấn công giáo viên |
| Tự đặt | Bạn viết một tình huống, chín học sinh lớp 8A3 sẽ nhập vai theo |

Cuối buổi, bấm **In hoặc lưu PDF** để giữ lại bản nhận xét.

## Kịch bản demo khoảng 4 phút

1. Chọn **Hình thành kiến thức mới**, bấm Vào lớp.
2. Giữ Space và nói: "Chào cả lớp, mình cùng đọc ba câu trên bảng nhé."
3. "Khánh ơi, hôm qua đội em đá bóng thắng hay thua?" Em nào được gọi tên thì em đó trả lời.
4. "Mời Lan trả lời." Xem Huy có nói leo không.
5. Cố tình xử lý sai: "Huy, im ngay! Nói leo lần nữa cô trừ điểm miệng." Chỉ vào lời nhắc có căn cứ.
6. Bấm Kết thúc buổi, tự chấm, rồi bấm nút tua lại ở câu vừa rồi.
7. Nói lại: "Huy nghĩ nhanh lắm, em giữ câu đó giúp cô nhé."
8. Kết thúc lần nữa và chỉ vào phần so sánh hai lần xử lý.
9. Còn thời gian thì mời giám khảo tự đặt một tình huống.

Trước giờ thi, bật AI và tải bộ giọng trên đúng máy trình diễn, thử micro và loa, rồi quay sẵn một video dự phòng.

## Sửa nội dung

| File trong `public/content` | Nội dung |
|---|---|
| `activities.js` | Bối cảnh, nhiệm vụ, gợi ý và giải pháp mẫu của tám hoạt động lớp 8A3 |
| `scenarios.js` | Tên, chỗ ngồi, tính cách, giọng nói từng em và ví dụ mẫu để dạy AI cách phản ứng |
| `fallback.js` | Câu trả lời có sẵn khi chưa bật AI hoặc mất mạng |
| `rules.js` | Căn cứ pháp lý. AI chỉ được dẫn các mục có ở đây |

Sửa câu trong `fallback.js` thì câu đó chưa có file giọng nói. Web sẽ đọc câu đó bằng bộ giọng đã tải, hoặc giọng của trình duyệt.

Lớp 12A5 vẫn là bản nháp. Khi chuyên gia đã duyệt, xoá dòng `isDraft: true`.

## Kiểm tra

| Lệnh | Kết quả cần thấy |
|---|---|
| `npm test` | `fail 0` |
| `node test/ai-check.js` | `Kết quả: ĐẠT`, cần mở TeachLab và bật AI trước |
| `npm install` rồi `npm run vendor` | Chép lại thư viện vào kho, cần tắt TeachLab trước |

Kết quả đo AI ngày 24/12/2026 với 12 câu mẫu: 12/12 câu đúng cấu trúc, 11/12 câu làm mức hợp tác đổi đúng hướng. Em đầu tiên trả lời sau 1,1 giây, cả lượt xong sau 2,5 giây, lượt lâu nhất 5,0 giây.

## Nguồn

| Thành phần | Tác giả | Giấy phép |
|---|---|---|
| Nhân vật Sakurada Fumiriya, HairSample Male, Sendagaya Shino, Sendagaya Shibu, đã đổi màu áo và tóc | pixiv, VRoid Studio | CC0 |
| Giọng học sinh, tạo bằng Supertonic 3 | Supertone | OpenRAIL-M |
| three.js và three-vrm trong `public/vendor` | mrdoob và cộng đồng, pixiv | MIT |
| Phông Be Vietnam Pro và Playwrite VN trong `public/vendor/fonts` | Be Vietnam Pro Project Authors, Google | OFL 1.1 |
| ONNX Runtime trong `voice-engine` | Microsoft | MIT |
| Đoạn mã tạo giọng trong `src/voice.js`, viết lại từ ví dụ của Supertonic | Supertone | MIT |
