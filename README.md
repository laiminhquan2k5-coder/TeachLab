# ULIS TeachLab

Lớp học mô phỏng để sinh viên sư phạm luyện xử lý tình huống. Bạn nói, học sinh trả lời bằng giọng nói, nét mặt và hành động. Mỗi tình huống diễn ra và được xử lý ngay trong một tiết học. Cuối buổi, bạn thấy tình huống đã giải quyết hay chưa, cùng cấp độ, một phản hồi và nhận xét kèm căn cứ. Cấp độ xếp theo luật cố định, AI không tham gia chấm.

Web chạy ngay trên máy của bạn. Khi bật AI, lời bạn nói được gửi tới Cloudflare để tạo câu trả lời. Tên, email và mật khẩu không được gửi đi.

## Dùng trên máy mới

Cần máy Windows 10 trở lên, có mạng và micro.

1. Trên trang GitHub này, bấm **Code**, chọn **Download ZIP**, rồi giải nén.
2. Bấm đúp **Mo-TeachLab.bat**. Lần đầu mất khoảng một phút để tải Node.js (38 MB) vào thư mục này. Máy đã có Node.js thì bỏ qua bước tải.
3. Edge tự mở trang chủ. Bấm **Đăng ký**, hoặc chọn luyện thử mà chưa cần tài khoản.

Windows có thể hiện "Windows protected your PC" vì file tải từ mạng. Bấm More info, rồi Run anyway. Đóng cửa sổ đen là tắt web.

## Bật AI, mỗi máy một lần

Chưa bật AI thì học sinh vẫn phản ứng, nhưng chỉ hiểu những cách nói thường gặp và dùng câu có sẵn. Bật AI thì các em hiểu nhiều cách nói hơn, mỗi lần đáp một khác, và nghe được cả tiếng Anh lẫn tiếng Việt.

1. Mở [trang Workers AI của Cloudflare](https://dash.cloudflare.com/?to=/:account/ai/workers-ai), bấm **REST API**.
2. Bấm **Create a Workers AI API Token**, rồi **Create API Token**. Chép API Token và Account ID.
3. Ở trang chọn tình huống, bấm biểu tượng mờ ở góc dưới bên trái, mở mục **Bật AI trên máy này**, dán vào rồi bấm Bật AI.

Khoá được lưu trong file `khoa-ai.json` trên máy đó và không được đưa lên GitHub, vì ai có khoá cũng dùng được lượt AI của nhóm. Muốn khỏi nhập lại ở máy khác thì chép file này bằng USB vào cùng thư mục. Cloudflare cho miễn phí 10.000 neuron mỗi ngày, đặt lại lúc 7 giờ sáng giờ Việt Nam. Hết lượt thì web tự dùng câu có sẵn, lớp học vẫn diễn ra bình thường. Muốn biết AI có đang chạy không thì xem mục cài đặt ở trang chọn tình huống.

## Tải bộ giọng, mỗi máy một lần

Ở trang chọn tình huống, bấm biểu tượng mờ ở góc dưới bên trái, rồi bấm **Tải bộ giọng, khoảng 400 MB** để mỗi học sinh có một giọng riêng. Mất mạng giữa chừng thì bấm lại để tải tiếp. Bộ giọng nằm trong thư mục `giong-noi`, muốn khỏi tải lại ở máy khác thì chép thư mục này bằng USB. Chưa tải thì web dùng giọng tiếng Việt của trình duyệt, máy không có thì chỉ hiện chữ.

## Nhạc nền ở trang chủ

Đĩa ở góc dưới bên phải bật và tắt nhạc nền, rê chuột vào đĩa để chỉnh âm lượng. Bài hát có bản quyền nên không nằm trong kho này. Muốn dùng trên máy khác thì chép file nhạc bằng USB vào `public/assets/audio/until-you.mp3`. Chưa có file thì đĩa chơi một điệu ngắn tạo bằng mã.

## Sáu tình huống, chia theo ba cấp

| Cấp | Tình huống công tác giảng dạy | Tình huống công tác chủ nhiệm |
|---|---|---|
| Cấp 1, sư phạm tiểu học | "Con đau bụng, con không đọc được", lớp 4, bản nháp | "Con không lấy bút của bạn", lớp 3, bản nháp |
| Cấp 2, lớp 6 đến lớp 9 | DH-01 "Can you speak Vietnamese?", lớp 6 | GD-07 "Cô thì biết cái gì", lớp 9 |
| Cấp 3, lớp 10 đến lớp 12 | "AI viết hay hơn em mà cô", lớp 12, bản nháp | "Học để làm gì hả cô?", lớp 11, bản nháp |

Mỗi tình huống xoay quanh một học sinh. Bản nháp cần nhóm chuyên môn duyệt trước khi dùng chính thức, nội dung ở `public/engine/draft-situations.js`.

Hai tình huống DH-04 "Cười vì cả lớp cười" và GD-01 "Nó giấu cặp em trước" vẫn có trong mã nhưng không hiện, vì mỗi cấp chỉ lấy hai bài. Muốn đổi bài thì sửa danh sách `schoolLevels` trong `public/engine/situations.js`.

## Ba văn bản dùng để nhận xét

1. Khen thưởng và kỷ luật học sinh, Thông tư 19/2025.
2. Chuẩn nghề nghiệp giáo viên, Thông tư 30/2026.
3. Luật Nhà giáo 2025.

Mỗi nhận xét dẫn đúng điều dành cho cấp học của tình huống. Ví dụ, học sinh tiểu học chỉ có hai biện pháp kỷ luật là nhắc nhở và yêu cầu xin lỗi.

## Trong phòng luyện

- Mỗi lớp có **9 học sinh**, mỗi em có tên hai chữ, tính cách và giọng riêng. Lớp của cấp nào thì tên, chỗ ngồi, cách nói và giọng hợp với cấp đó. Danh sách nằm ở `public/engine/classroom.js` và `public/engine/roles.js`.
- Các em có hơn 40 cử chỉ, mỗi lượt đáp có hai nhịp, và các bạn xung quanh cũng phản ứng theo điều bạn vừa nói.
- Gọi tên em nào thì em đó trả lời, gọi "Minh Quân" hay chỉ "Quân" đều được. Bạn cũng có thể bấm vào em đó, hoặc chọn tên ở ô **Nói với**.
- Buổi nào cũng bắt đầu ở bục giảng, nhìn thấy cả lớp. **Đứng ở bục giảng** thì cả lớp nghe thấy. **Đến bàn** học sinh thì nói riêng, em dễ mở lòng hơn. Bạn đến được bàn của bất kỳ em nào: bấm **Đến bàn** rồi chọn tên trên sơ đồ chỗ ngồi. Đứng ở bàn em nào mà không gọi tên ai thì em đó trả lời. Tình huống lớp 11 còn có thể mời em ra cửa.
- Bấm **Space** để bật micro, nói xong bấm lần nữa để gửi. Giữ phím trong lúc nói rồi thả ra cũng được. Mũi tên cạnh nút nói là chỗ chọn hẳn cách **Giữ để nói**.
- Mỗi lượt nói nhiều nhất 20 giây. Từ giây thứ 10 nút nhắc bạn chốt ý, hết giờ thì tự gửi. Bạn nói chen vào thì học sinh dừng lại. Không dùng micro thì gõ vào ô bên dưới.
- Nút **i** ở góc trên bên phải mở lá thư hướng dẫn: điều cần chú ý lúc này, câu hỏi gợi mở theo từng bước, nội quy và cách điều khiển. Ở chế độ Luyện tập, lớp dừng lại khi bạn đọc thư. Nội quy cũng hiện ở trang giới thiệu trước khi vào lớp.
- Tình huống nào cũng chọn được dạy bằng tiếng Việt hoặc tiếng Anh. Bạn tự xưng cô hay thầy thì các em gọi theo.
- Bạn nói gì ngoài kịch bản các em cũng đáp, như hỏi thăm chuyện ăn uống hay bóng đá. Bật AI thì lời đáp đúng ý và tự nhiên hơn nhiều.
- Góc trên bên trái là mục tiêu và ba bước, góc trên bên phải là cảm xúc của học sinh chính.
- Chế độ **Luyện tập** có ba bước Nhận diện, Phân tích, Xử lý, chỉ số và gợi ý. Gợi ý lần đầu là một câu hỏi để bạn tự nghĩ, vẫn vướng ở bước đó thì mới có câu mẫu. Chế độ **Thử thách** ẩn những phần đó.
- Không giới hạn số câu bạn nói, chỉ giới hạn thời gian cả buổi. Nói quá nhiều thì em bớt tin và lớp dễ ồn hơn.
- Im lặng cũng là một lựa chọn. Nếu lý do chưa được giải quyết, điện thoại cất rồi vẫn có thể được lấy ra lại.

## Cấp độ cuối buổi

Trang nhận xét ghi cấp độ của bạn, kèm một phản hồi về việc nên làm tiếp.

| Cấp | Khi nào |
|---|---|
| 1. Chán | Hết giờ mà chưa xử lý xong, học sinh mất bình tĩnh quá lâu, hoặc chưa đạt nửa số mục tiêu |
| 2. Tạm được | Dừng giữa chừng, nhưng đã đạt từ nửa số mục tiêu |
| 3. Tốt | Đạt đủ mục tiêu trong giờ, còn lời chưa phù hợp hoặc nói hơi nhiều lượt |
| 4. Xuất sắc | Đạt đủ mục tiêu, không có lời nào chưa phù hợp, và chỉ hơn cách xử lý tham khảo nhiều nhất 3 lượt nói |

## Trang cộng đồng và gói học

Trang `public/cong-dong.html` giới thiệu nhóm Facebook, nhóm Zalo, gói luyện tập, tài liệu, tập huấn và kỳ thi. Trước khi cho người ngoài xem, cần điền link và ảnh QR thật của nhóm:

1. Chép hai ảnh QR vào thư mục `public/assets`.
2. Mở `public/cong-dong.html`, tìm `const groups` ở gần đầu file. Điền link vào `link` và tên ảnh vào `qrFile`.

Có link thì nút **Vào nhóm** mới hiện. Hai ảnh `qr-facebook-mau.png` và `qr-zalo-mau.png` là mã mẫu, quét không vào nhóm nào. Mọi mức giá trên trang đều là dự kiến.

## Kịch bản demo khoảng 4 phút, tình huống GD-07

1. "Cả lớp cất điện thoại đi, mình làm tiếp bài 3 nhé."
2. "Quân, lời vừa rồi là không chấp nhận được. Lát nữa cô nói riêng với em."
3. Chờ khoảng 20 giây cho lớp làm bài, rồi bấm **Đến bàn**, chọn **Minh Quân**.
4. "Cô hiểu em đang lo. Có chuyện gì thế em?"
5. "Hay là em để điện thoại trên bàn cô, có tin cô gọi em ngay nhé?"
6. Chờ lớp làm bài yên một lúc. Buổi luyện kết thúc bằng "Đã giải quyết", cấp 4, và trang nhận xét.
7. Vào lại, thử quát Minh Quân trước lớp để thấy em phản ứng khác hẳn.

Trước giờ thi, bật AI và tải bộ giọng trên đúng máy trình diễn, thử micro và loa, rồi quay sẵn một video dự phòng.

## Cách hoạt động

Bộ máy bằng mã giữ mọi trạng thái và quyết định kết quả. AI chỉ hiểu lời giáo viên và diễn lời học sinh trong giới hạn được giao.

| Phần | Ở đâu |
|---|---|
| Bộ máy mô phỏng, chạy lại được từ nhật ký | `public/engine/engine.js` và các file cùng thư mục |
| Mọi con số điều chỉnh được | `public/engine/config.js` |
| Tình huống, nguyên nhân, gợi ý | `public/engine/situations.js`, `public/engine/draft-situations.js` |
| Câu dự phòng và cách hiểu bằng từ khoá | `public/engine/templates.js`, `public/engine/keywords.js` |
| Phần tự học để hiểu lời giáo viên khi không có AI | `public/engine/learned.js`, `public/engine/learned-weights.js` |
| AI phân loại lời, sửa chữ micro nghe nhầm, đóng vai, viết nhận xét | `src/classify.js`, `src/hearing.js`, `src/act.js`, `src/review.js` |
| Kiểm duyệt lời AI viết cho học sinh | `public/engine/validator.js` |
| Tài khoản và buổi luyện, lưu trong `du-lieu` trên máy | `src/accounts.js`, `src/store.js` |
| Nhân vật, lớp học và tranh minh hoạ | `public/dolls.js`, `public/phong/scene.js`, `public/phong/pictures.js` |
| Nút nói, thư hướng dẫn và nội quy phiên | `public/phong/mic.js`, `public/phong/guide.js` |
| Bốn cấp độ và phản hồi sau buổi luyện | `public/engine/ranks.js` |
| Căn cứ pháp lý và chỉ báo | `public/content/rules.js`, `public/engine/indicators.js` |

File `learned-weights.js` do công cụ train tạo ra, đừng sửa tay. Công cụ này để riêng, không nằm trong kho.

Tên các chỉ báo CB-001 đến CB-012 đang được viết tóm tắt. Hai chỉ báo TL-01 và TL-02 là phần viết thêm để ghi nhận lời tốt, cần nhóm duyệt. Khi có bảng ChiBao và DieuKhoan chính thức, thay nội dung trong hai file ở dòng cuối của bảng.

## Kiểm tra

| Lệnh | Kết quả cần thấy |
|---|---|
| `npm test` | `tests 240`, `fail 0`, gồm 13 bài kiểm tra bộ máy trong bản đặc tả. Riêng bài 12 khác bản đặc tả: buổi luyện không tự dừng vì nói quá nhiều câu |
| `node test/ai-check.js` | `Kết quả: ĐẠT`, cần mở TeachLab và bật AI trước |
| `npm install` rồi `npm run vendor` | Chép lại thư viện vào kho, cần tắt TeachLab trước |

Các bài kiểm tra phần mới nằm trong thư mục `test`: `mic.test.js` cho nút nói, `guide.test.js` cho lá thư và gợi ý, `ranks.test.js` cho cấp độ, `names.test.js` cho tên hai chữ, `learned.test.js` cho phần tự học.

## Nguồn

| Thành phần | Tác giả | Giấy phép |
|---|---|---|
| Giọng học sinh, tạo bằng Supertonic 3 | Supertone | OpenRAIL-M |
| Phông Baloo 2, Nunito và Playwrite VN trong `public/vendor/fonts` | Ek Type, Vernon Adams, Google | OFL 1.1 |
| ONNX Runtime trong `voice-engine` | Microsoft | MIT |
| Đoạn mã tạo giọng trong `src/voice.js`, viết lại từ ví dụ của Supertonic | Supertone | MIT |
