# SoloHost Browser v11.3.0 — Nhận diện ý định tự nhiên đa ngôn ngữ + nối LLM

Nền: v11.2.2. Kiểm chứng trong sandbox **không có Internet và không có nhà cung cấp AI thật** → tầng LLM được test bằng nhà cung cấp giả lập (mock); chưa gọi mô hình thật.

## 1. Đã làm (có test)

| Hạng mục | Chi tiết | Test |
|---|---|---|
| Nối LLM vào nhận diện ý định | `POST /api/intent`: luật chạy trước (0 ms); chỉ khi độ tin cậy < 0.75 mới gọi AI đã cấu hình của người dùng **1 lần nhỏ** (≤160 token, timeout 3 s) → trả ngôn ngữ + CHAT/QUICK_LOOKUP/TASK (+ câu hỏi làm rõ) | `test/intent-llm.js`, `test/intent-route.js` |
| An toàn/kiểm soát chi phí | kiểm JSON nghiêm ngặt (chịu được ```fence```, bỏ qua đầu ra rác), mô hình quá do dự không ghi đè luật, cache, tối đa 30 lần/phút, ngắt mạch sau 3 lỗi (nghỉ 60 s), chống chèn lệnh (`<message>` là dữ liệu), chỉ gửi đúng tin nhắn (không lịch sử, không nội dung trang). Tắt: `SOLOHOST_INTENT_LLM=0`; chính xác nhất: `SOLOHOST_INTENT_LLM_LEVEL=always` | cùng test |
| Hỏi làm rõ theo ngôn ngữ người dùng | Khi AI thật sự không chắc, app hỏi 1 câu ngắn thay vì đoán giữa "chat" và "chạy Agent" | logic ở `ai-panel.js` (chưa có test giao diện) |
| Hiểu câu tự nhiên hơn (luật) | cách nhờ lịch sự/mong muốn (23 ngôn ngữ), động từ biến cách (id, tr, ru, uk, ko…), câu hỏi thông tin trực tiếp (thời tiết/tin tức/tỷ giá) → tra cứu, "tóm tắt/liệt kê" chỉ là việc trên web khi có dấu hiệu web (nguồn, tin, giá, hôm nay…), "tìm … rẻ nhất" → tác vụ, câu có dấu hiệu yêu cầu/mua sắm/web nhưng không có động từ biết trước → độ tin cậy thấp để LLM quyết | `test/intent-natural.js`: 72/72 câu × 18 ngôn ngữ; `test/intent-golden.js`: 120/120 × 24 ngôn ngữ |
| Ngôn ngữ trả lời khi chưa có LLM | nhận diện chữ Latinh bằng từ dừng cho 13 ngôn ngữ (en, es, fr, pt, de, it, nl, id, tr, pl, vi, ro, sv) | 13/13 |
| Trộn ngôn ngữ | từ điển gộp mọi ngôn ngữ nên "so sánh price iPhone giúp mình", "帮我 compare…" hoạt động | `intent-natural.js` |

Đo trên 11 câu **ngoài từ điển** (tiếng lóng/động từ lạ): trước khi sửa, 7/11 bị gán CHAT với độ tin cậy 0.8 (tức không bao giờ hỏi LLM); sau khi sửa, 9/11 được chuyển cho LLM.

## 2. Thay đổi ngoài yêu cầu (có giải thích)
- `server-app.js`: route `/api/intent` giờ gọi `lib/intent/route-handlers.js` (cùng đường dẫn, thêm trường `source`, `llm_used`, `needs_clarification`, `clarify_question`; thêm `GET /api/intent/stats`). Tương thích ngược.
- `public/ai-panel.js`: đọc thêm các trường trên và hiển thị câu hỏi làm rõ; luồng còn lại giữ nguyên.
- Quy tắc cũ "mọi câu có từ so sánh/tóm tắt/liệt kê = TASK" đổi thành "chỉ khi có dấu hiệu web" để tránh nhầm "tóm tắt cốt truyện Hamlet" thành việc của Browser Agent.

## 3. Chưa làm / hạn chế (nói thẳng)
- **Chưa thử với mô hình AI thật** (không có mạng/khóa). Prompt phân loại, độ trễ và chi phí thực tế cần đo trên máy bạn: xem `GET /api/intent/stats` (số lần gọi/thành công/thất bại).
- Mỗi câu mơ hồ thêm một lần gọi AI (khoảng 1–3 giây trước khi trả lời); câu rõ ràng không bị ảnh hưởng. Nếu không muốn, đặt `SOLOHOST_INTENT_LLM=0`.
- Câu **không có bất kỳ dấu hiệu nào trong từ điển** (ví dụ "Zeig mir Flüge nach Berlin für nächste Woche") vẫn bị coi là chat với độ tin cậy 0.8 nên không hỏi LLM; dùng `SOLOHOST_INTENT_LLM_LEVEL=always` để hỏi LLM mọi câu (chính xác hơn, tốn lượt gọi hơn).
- Khi **không có AI**: các câu mơ hồ mặc định là CHAT (an toàn, không tự chạy trình duyệt) nên có thể bỏ sót yêu cầu duyệt web diễn đạt lạ.
- Các bộ test do chính tôi viết cùng từ điển nên **lạc quan**; cần kiểm thử mù với người bản ngữ.
- Chưa có test giao diện cho câu hỏi làm rõ; chưa chạy cùng server thật (thiếu `express`).
- Ngôn ngữ trả lời của chat vẫn do prompt chat hiện có ("answer in the user's language"); bản này chưa truyền ngôn ngữ đã nhận diện sang chat.

## 4. Kết quả kiểm tra
- `npm run verify`: PASSED (gồm 3 test Chromium thật).
- Toàn bộ 50 test trong `npm test`: đạt. Riêng `security.js` bị quá giờ khi chạy dồn 3 luồng song song nhưng **đạt khi chạy riêng** (giống các bản trước).
