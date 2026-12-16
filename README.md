# Sổ đánh giá năng lực HK2

Ứng dụng web để giáo viên đánh giá phẩm chất, năng lực học sinh theo từng tiết của chương trình học kỳ 2 (năm học 2026–2027):
Tự nhiên và Xã hội lớp 1–3, Khoa học lớp 4, Công nghệ lớp 2, 3, 4, 6, 7, 8 và Kỹ năng sống lớp 1–9.

- **Lớp & học sinh:** tạo lớp, dán danh sách học sinh (mỗi dòng một tên).
- **Chấm theo tiết:** chọn lớp → môn → bài → ngày; bấm CHT / HT / HTT cho từng tiêu chí; ghi chú biểu hiện đặc biệt theo ngày.
- **Tiến trình từng em** và **Tổng hợp toàn diện** qua mọi môn, tải được CSV.
- **Bộ tiêu chí:** biểu hiện, cách đo, ngưỡng 3 mức và câu nhận xét của từng tiết (`crit.json`).

## Lưu dữ liệu bằng Google Apps Script

1. Tạo một Google Sheet mới → **Tiện ích mở rộng → Apps Script**.
2. Dán toàn bộ `Code.gs`, đổi `TOKEN` thành mã bí mật riêng, bấm Lưu.
3. **Triển khai → Triển khai mới → Ứng dụng web**: Thực thi với tư cách *Tôi*, Ai có quyền truy cập *Bất kỳ ai*. Cấp quyền khi Google hỏi.
4. Mở app, vào **Cài đặt**, dán địa chỉ Web app (đuôi `/exec`) và mã bí mật, bấm **Lưu và kiểm tra kết nối**.

Dữ liệu nằm ở sheet `DuLieu` (không sửa tay). Menu **Sổ đánh giá → Làm mới bảng KetQua** tạo bảng kết quả dễ đọc.
Khi chưa nối Google Sheet, app lưu tạm trên trình duyệt của máy đang dùng; khi mất mạng, app giữ thay đổi và tự gửi lại.

Khi sửa `Code.gs`, cô chọn **Triển khai → Quản lý triển khai → Chỉnh sửa → Phiên bản mới** để địa chỉ Web app giữ nguyên.

## Mở trên máy khác không cần nhập lại

Trong tab **Cài đặt**, bấm **Tạo và chép link mở nhanh**. Gửi link đó cho chính mình rồi mở một lần trên máy mới: máy tự nối với Google Sheet và nhớ cho các lần sau. Link chứa mã bí mật, nên chỉ gửi cho chính mình.

## Khóa dữ liệu bằng mật khẩu

Trang app công khai chỉ có giao diện. Link Web app được gắn sẵn trong index.html (DEFAULT_URL), nhưng dữ liệu chỉ mở được khi nhập đúng mật khẩu (TOKEN trong Code.gs). Mỗi máy nhập một lần là nhớ; nút **Khóa app trên máy này** trong Cài đặt để máy quên mật khẩu.

## Chạy app

Mở `index.html` qua một máy chủ web (ví dụ GitHub Pages). Mở trực tiếp tệp trên máy sẽ không tải được `crit.json`.

Kho này không chứa tên học sinh: danh sách lớp và kết quả chỉ nằm trong Google Sheet của giáo viên.

## Mỗi lớp – môn một tab trong Google Sheet
Từ bản này, mỗi lần cô chấm, Sheet tự có tab tên "Tên lớp - Tên môn" (ví dụ "Lớp 4A - Khoa học 4").
Hàng là học sinh, mỗi buổi chấm là một nhóm cột: tiêu chí đã chấm (CHT/HT/HTT, tô màu) và cột Ghi chú.
Tab DuLieu vẫn là dữ liệu gốc của app, cô đừng sửa tay. Tab ẩn _Nhan giữ tên bài và tên tiêu chí.
Menu Sổ đánh giá > Làm mới các bảng lớp – môn dựng lại toàn bộ các tab khi cần.
Sau khi dán Code.gs mới: Triển khai > Quản lý các lần triển khai > bút chì > Phiên bản: Phiên bản mới > Triển khai. Link /exec giữ nguyên.

## Danh sách lớp dùng chung, tự lưu
- Thêm lớp, thêm, sửa hoặc xóa học sinh, đổi tên lớp: app lưu ngay lên Google Sheet, không có nút lưu riêng.
- Giáo viên khác mở app (cùng link, cùng mật khẩu) thấy ngay các lớp đã nhập. App tự tải lại danh sách lớp khi quay lại trang và mỗi phút một lần.
- Mở lại app: lớp hiện ngay từ bản lưu trên máy, rồi cập nhật từ Sheet; mất mạng vẫn thấy lớp.
- Lớp tạo lúc chưa nối Sheet (lưu tạm trên máy) được tự đưa lên Sheet ngay khi mở khóa.
- Hai giáo viên cùng sửa một lớp cùng lúc thì bản lưu sau cùng được giữ.
