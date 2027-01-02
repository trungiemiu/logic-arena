# Logic Arena

[Chơi trên GitHub Pages](https://trungiemiu.github.io/logic-arena/)

Mỗi ván mới chọn một ảnh từ bộ 100 thành phố theo lượt xáo trộn. Mỗi bảng có tối đa một vùng màu chỉ gồm một ô. Đặt đúng một biểu tượng trong mỗi hàng, cột, vùng màu. Hai biểu tượng không được kề nhau kể cả theo đường chéo. Chạm hai lần hoặc Enter để đặt hay gỡ. Ở Beginner, chạm một lần hoặc Space để đánh dấu. Dùng các phím mũi tên để di chuyển.

## Đấu 1v1 trong phòng riêng

1. Chọn **Đấu 1v1**, nhập biệt danh, đặt kích thước và độ khó, bấm **Tạo phòng riêng**.
2. Bấm mã phòng để chép link và gửi riêng cho bạn. Bạn chơi có thể nhập mã 6 ký tự trực tiếp.
3. Cả hai bấm **Sẵn sàng**. Chủ phòng bấm **Bắt đầu**. Mỗi người tự giải trên bảng riêng. Ai bấm **Kiểm tra** với đáp án đúng trước sẽ được 1 điểm.
4. Cả hai chọn **Đấu lại** để trở về phòng chờ. Phòng hết hạn sau 2 giờ.

Bản Pages mặc định dùng WebRTC qua PeerJS Cloud để tìm nhau. Chủ phòng xử lý lượt nộp và tính điểm. Giữ tab chủ phòng mở. Người có mã có thể vào ghế trống, vì vậy chỉ gửi cho người được mời. Trình duyệt trao đổi thông tin kết nối mạng khi thiết lập WebRTC. Không dùng cho thi đấu có giải thưởng. Một số mạng chặn kết nối trực tiếp. Khi tải lại, dùng cùng trình duyệt và link mời để kết nối lại. Không gửi từng thao tác cho đối phương.

## Chạy trên máy với Node 22.12+

```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
npm run assets
npm run test:e2e
npm run build
```

Playwright dùng Edge trên Windows. Bài kiểm thử phòng WebRTC cần Internet. GitHub Actions kiểm tra mã, đề và ảnh rồi xuất bản apps/web/dist từ main. Trong Settings → Pages chọn GitHub Actions. Vite dùng đường dẫn tương đối, link phòng dùng hash.

- apps/web/src chứa React, điều khiển bàn chơi, lưu tiến độ, Web Worker và hai cách kết nối phòng.
- packages/engine chứa luật, bộ sinh, solver và chuyển trạng thái phòng dùng chung.
- functions chứa Firebase Callable Function. Các lệnh ghi phòng đi qua transaction.
- npm run generate tái tạo ngân hàng v3 theo seed cố định. Giữ ID và nội dung đã phát hành khi thay phiên bản.
- 3.700 màn chiến dịch gồm 700 màn 6×6, 1.100 màn 8×8, 1.100 màn 10×10 và 800 màn 12×12. Thêm 560 đề dự phòng cho kích thước lẻ. Trong từng chương, 10 màn đầu có 3 biểu tượng đặt sẵn, 20 màn tiếp có 2, 30 màn tiếp có 1 và từ màn thứ 61 là bảng trống. Đấu 1v1 luôn bắt đầu với bảng trống. Trong mỗi nhóm có cùng số biểu tượng đặt sẵn, các đề được xếp theo số nút tìm kiếm cộng ba lần số điểm phân nhánh. Thứ tự chưa hiệu chỉnh bằng dữ liệu người chơi.
- Chế độ hằng ngày chọn theo ngày UTC. Tiến độ nằm trên trình duyệt.

## Hồ sơ, kỷ lục và album

Lần đầu mở game, nhập biệt danh hoặc chọn **Chơi với tư cách khách** để nhận tên ngẫu nhiên. Nhấn lời chào trên trang chủ hoặc chọn **🏆 → Hồ sơ → Chuyển hồ sơ** để thêm người chơi trên cùng máy. Game giữ dữ liệu cũ cho hồ sơ đầu tiên. Đổi tên không làm mất tiến độ. Trong phòng 1v1, biệt danh tự điền có thể sửa riêng cho trận đấu.

Mỗi hồ sơ có tiến độ, ván dở, kỷ lục, huy hiệu, album và cài đặt riêng. Không có mật khẩu cho hồ sơ khách. Người dùng chung trình duyệt đều có thể chuyển hồ sơ. Nếu kết nối Google sau này, tùy chọn gộp chỉ lấy dữ liệu của hồ sơ khách đang chọn.

Chọn 🏆 ở trang chủ. Chế độ khách lưu dữ liệu trong trình duyệt, không yêu cầu đăng nhập. Xóa dữ liệu trang sẽ xóa tiến độ khách. Lịch sử đối đầu nhóm theo biệt danh, vì vậy hai người trùng tên sẽ nằm cùng nhóm. Thời gian chơi cộng dồn khi mở bàn chơi ở tab đang hiển thị. Thời gian giải theo đồng hồ từng ván. Huy hiệu và album dựa trên ván thắng, không tính luyện tập Daily. Ván cũ chỉ có kỷ lục được lưu từ trước.

## Kiểm tra đồng bộ Google giả lập

Dùng Firebase CLI và Java tương thích. Mở ba terminal PowerShell trong thư mục gốc.

1. Chạy `firebase emulators:start --only auth,firestore --project demo-catlogic`.
2. Đặt `$env:VITE_USE_EMULATORS="true"` rồi chạy `npm run dev -- --host 127.0.0.1 --port 5182`.
3. Đặt `$env:GAME_URL="http://127.0.0.1:5182/"` và `$env:ARENA_EMULATOR="1"`, sau đó chạy `npx playwright test tests/account.spec.ts`. Chỉ dùng dữ liệu thử. Kiểm thử yêu cầu Firestore trả 403 khi tài khoản thứ hai cố đọc hay xóa hồ sơ tài khoản đầu tiên.

## Kết nối Google thật sau này

Bật Google trong Firebase Authentication, thêm trungiemiu.github.io vào Authorized domains và cấu hình Firestore. Sau khi kiểm tra đúng dự án và quyền, chạy `firebase deploy --only firestore:rules --project PROJECT_ID`. Thêm VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_APP_ID và VITE_FIREBASE_API_KEY từ cấu hình Firebase Web App vào Settings → Secrets and variables → Actions → Variables rồi chạy lại workflow Logic Arena. Để VITE_FIREBASE_ROOMS=false để giữ phòng WebRTC. Không đưa khóa quản trị vào biến VITE.

Hồ sơ Google tách biệt với khách trên cùng máy. Khi đăng nhập, chọn gộp nếu muốn chép tiến độ khách. Kỷ lục lấy thời gian ngắn hơn, màn mở khóa lấy mức cao hơn, lịch sử được gộp theo từng ván. Ván dở dùng lần cập nhật mới nhất. Hồ sơ lưu tại profiles/{uid}, gồm biệt danh, thống kê, lịch sử đối thủ, thiết lập và ván đơn đang chơi. Không lưu mã xác thực phòng. Bản nén giới hạn 950.000 byte. Dùng trình duyệt hỗ trợ CompressionStream. Chọn Đồng bộ ngay trước khi chuyển thiết bị. Tránh chơi cùng một ván trên hai thiết bị đồng thời. Đăng xuất quay về hồ sơ khách, dữ liệu tài khoản vẫn có bản lưu cục bộ.

## Phòng Firebase tùy chọn

Cài Firebase CLI và Java tương thích. Chạy npm run emulators trong terminal thứ nhất. Chép .env.example thành apps/web/.env.local, đặt VITE_USE_EMULATORS=true rồi chạy npm run dev trong terminal khác. Dùng hai hồ sơ trình duyệt riêng biệt. Chạy npm run test:emulator để kiểm tra phân quyền và hai lượt nộp đồng thời trên máy.

Khi có dự án Firebase được phép triển khai, kiểm tra chi phí trước khi bật Functions. Bật Anonymous Auth, Firestore và thêm domain Pages. Chạy npm run build, kiểm tra emulator, sau đó với quyền phù hợp chạy firebase deploy --only firestore:rules,functions --project PROJECT_ID. Đặt các biến VITE_FIREBASE_* của web app trong GitHub Actions Variables, đặt VITE_FIREBASE_ROOMS=true, region mặc định us-central1, chạy lại workflow Pages. Không đưa khóa quản trị vào frontend.

## Nguồn ảnh

[Xem thông tin từng ảnh](apps/web/public/backgrounds/manifest.json). Ảnh từ Wikimedia Commons được đổi kích thước và chuyển WebP. Mỗi ảnh giữ giấy phép riêng ghi trong manifest và mục © Ảnh trên màn hình, gồm liên kết tác giả, bản gốc và giấy phép. Các bản chuyển đổi CC BY-SA tiếp tục áp dụng cùng giấy phép.
