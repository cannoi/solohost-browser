# SoloHost Browser v11.2.0 — Báo cáo nâng cấp

Nền: `solohost-browser-v11_1_3.zip`. Mục tiêu giữ nguyên: app quốc tế tinh gọn · trả lời theo ngôn ngữ người dùng · AI hữu ích cho người dùng phổ thông.
Kiểm chứng trong sandbox có Chromium + Playwright nhưng **không có Internet và không có `express`** (không dựng được server đầy đủ).

## 1. Đã làm (có test)

| Hạng mục | Kết quả | Bằng chứng |
|---|---|---|
| Lập lịch song song theo sự kiện | `runDag` không còn chờ theo "đợt"; phụ thuộc không giải được → `skipped`, không treo | `test/scheduler-event-driven.js`; bench 12 job/3 luồng: **1854 → 863 ms (−53%)** |
| Điều tiết tài nguyên | `lib/resource-governor.js` chọn mức song song theo RAM/CPU (env `SOLOHOST_AGENT_CONCURRENCY`) | cùng test |
| Crawler | bỏ sleep cố định 450 ms → chờ DOM yên (trần 450 ms); `MAX_JOBS` thích ứng | nạp module OK; chưa đo trên web thật |
| Nhận diện lệnh mọi ngôn ngữ | từ điển dữ liệu 24 ngôn ngữ (`lib/intent/verbs.json`), URL không bị nhầm là động từ, câu hỏi/giải thích không URL = CHAT; client gọi `/api/intent` (1 nguồn) | `test/intent-golden.js`: **120/120** + 9 câu chat bẫy + 3 ca URL |
| 7 ngôn ngữ UI đầy đủ | en, vi, zh, es, fr, pt, hi, ar: 96 khóa × 8, `i18n.js` ≡ `locales/*.json` | `test/i18n-parity.js` |
| Live: chuột ảo + bàn phím + zoom + hướng dẫn | `public/live-tools.js`: touchpad ảo, trái/phải/đúp, kéo, cuộn, zoom ＋/－/1:1 theo dõi con trỏ, ô nhập Unicode/IME, hàng phím chức năng, tour 4 bước + nút "?", khóa khi Agent chạy | `test/e2e-live-tools.js` trong **Chromium thật** |
| Bỏ thao tác cảm ứng trên canvas Live | touch bị bỏ qua; chuột/bút/bàn phím cứng vẫn dùng bình thường | E2E |
| Tọa độ chính xác khi zoom | ánh xạ nhận biết letterbox | 32 điểm nhấp ≤ 2 px ở zoom 1/1.5/2/2.5 + cuộn |
| Cổng chất lượng | `npm run verify` mở rộng (script thiếu, JSON, danh sách test, suite mới, E2E) | VERIFY PASSED |

## 2. Thay đổi ngoài yêu cầu (bắt buộc, có giải thích)
1. `test/chrome-toolbar.js`: bỏ assert nút noVNC (đã được Live thay thế từ trước; code app.js đã null-guard).
2. `test/agent-bugfix-playbooks-secret.js`: chấp nhận `waitStable` dùng chung từ `lib/wait-stable.js` (test cũ đòi hàm cục bộ).
3. `test/agent-resource.js`: thêm `process.exit(0)` — test in PASS nhưng timer của engine giữ tiến trình không thoát (lỗi có sẵn ở v11.1.3).
4. `public/live-view.js`: chỉ đổi 2 điểm — bỏ qua touch, ánh xạ tọa độ letterbox.
5. `public/app.js`: bộ điều khiển Live dùng SoloI18n thay literal en/vi và gắn/gỡ LiveTools.
6. `public/ai-panel.js`: hỏi `/api/intent` trước khi quyết định chạy Agent; regex cũ giữ làm dự phòng offline.
7. Dọn thư mục `data/` do test sinh ra (không đóng gói).

## 3. Chưa làm / hạn chế (nói thẳng)
- **Chưa đo tốc độ duyệt web thật**: sandbox không có Internet. Số −53% là của bộ lập lịch (mô phỏng); `npm run bench -- --url ...` đo trình duyệt thật khi bạn chạy trên máy có mạng.
- **Chưa chạy server đầy đủ + WebSocket Live + CDP** (thiếu `express`). Phần client Live đã test trong Chromium thật; đường server `live-stream.js` chỉ được kiểm tra nạp module và code, chưa E2E.
- **Zoom chưa phải zoom thật của Chromium**: là phóng to phía client (tọa độ chính xác, nhưng ảnh có thể mờ khi >1×, vì độ phân giải luồng hình giữ nguyên). Zoom thật theo device-scale cần thử trên Chromium + luồng screencast.
- **Tầng 2 (LLM) của phân loại ý định chưa nối vào nhà cung cấp mô hình**: `/api/intent` hiện chỉ dùng tầng 1 (luật + từ điển). Bộ test 120/120 do cùng tác giả với từ điển nên **lạc quan**; cần kiểm thử mù với người bản ngữ.
- Chưa làm: pipeline prefetch trong lúc chờ LLM; mở rộng chạy song song action chỉ-đọc giữa nhiều tab (v11.1.1 đã có trong một bước).
- Hàng đợi `dispatchEvent` theo phiên giữ nguyên: đã kiểm tra input Live đi thẳng qua CDP nên không xếp hàng sau agent.
- Một số chuỗi vẫn chỉ en/vi (ví dụ bảng cookie, thông báo sâu trong app.js); 7 ngôn ngữ mới đã đủ ở các khóa i18n, nhưng chưa rà từng chuỗi viết cứng.
- Ngôn ngữ thêm (ja, ko, de, ru, id, tr, th) chưa thêm vào UI; chúng đã được **nhận diện lệnh** nhưng chưa có bản dịch giao diện.

## 4. Kết quả kiểm tra
- `npm run verify`: PASSED.
- 45 test trong `npm test`: đạt (chạy song song; `security.js` đạt khi chạy riêng, quá giờ khi chạy dồn 4 luồng).

## 5. Bản vá 11.2.1 — gộp thanh địa chỉ, tab, nội dung và ô nhập chat vào một cửa sổ
- Nguyên nhân: khung chat AI là pop-up có lớp mờ phủ lên thanh địa chỉ và tab (như một cửa sổ thứ hai).
- Sửa: khung chat **gắn vào cùng bố cục** (cột bên phải trên màn hình rộng, khung dưới trên điện thoại); thanh địa chỉ, tab, nội dung và ô nhập chat cùng hiển thị, thanh địa chỉ/tab vẫn bấm được khi chat mở, không còn lớp mờ.
- Kiểm chứng: `test/e2e-ai-dock.js` trong Chromium thật ở 3 cỡ màn hình + ảnh chụp.
- Chưa làm: gộp thanh địa chỉ và ô chat thành MỘT ô duy nhất (nếu bạn muốn nghĩa này, cần quyết định giao diện); kéo đổi độ rộng khung chat; đã kiểm tra bố cục tĩnh, chưa chạy cùng server thật.

## 6. Bản vá 11.2.2 — thanh địa chỉ và ô nội dung dùng chung một khung
- Nguyên nhân (đo được): hàng thanh địa chỉ có `overflow-x: auto`; cửa sổ hẹp (~345 px) các nút tràn nên hiện **thanh cuộn ngang riêng**, và mọi vùng cuộn dùng thanh cuộn hệ thống dày/trắng → trông như hai cửa sổ có thanh cuộn riêng. Lỗi này cũng làm cắt danh sách chọn ngôn ngữ.
- Sửa: bỏ cuộn ở hàng địa chỉ, thanh địa chỉ co giãn + nút thu nhỏ trên màn hình hẹp, thanh cuộn mảnh theo màu giao diện.
- Kiểm chứng: `test/e2e-one-frame.js` ở 6 độ rộng; test này **fail trên 11.2.1** và đạt trên 11.2.2.
- Hạn chế: thanh cuộn bên trong chính trang web được mở (trang bên thứ ba trong iframe/bridge) do trang đó quyết định, app chưa can thiệp; ở 345 px ô địa chỉ khá hẹp (~130 px).
