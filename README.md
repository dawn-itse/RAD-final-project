# SaigonBite · Kịch bản demo Team F7

## Mở demo

Mở `index.html` bằng Chrome hoặc Edge. Giữ `index.html`, `styles.css`, `domain.js` và `app.js` cùng thư mục. Demo chạy offline. Nếu trình duyệt chặn bộ nhớ đối với file mở trực tiếp, các thao tác vẫn dùng được trong phiên đang mở.

Chọn màn hình bằng thanh phía dưới. Bấm **Reset demo data → Reset data** trước mỗi lượt trình bày.

[Figma để nộp · bốn sketch](https://www.figma.com/design/50GhhnryD3kS1qI93DiPpG/SaigonBite-%7C-Team-F7-%C2%B7-Frontend-Sketch---Prototype?node-id=4-370) · [Trình chiếu prototype](https://www.figma.com/proto/50GhhnryD3kS1qI93DiPpG/SaigonBite-%7C-Team-F7-%C2%B7-Frontend-Sketch---Prototype?node-id=2-19&page-id=0%3A1&starting-point-node-id=2%3A19&scaling=min-zoom&show-proto-sidebar=1) · [Bảng đối chiếu SSD → UI](https://www.figma.com/design/50GhhnryD3kS1qI93DiPpG?node-id=4-525)

Trong Figma, trang **Sketches · SSD to UI** chứa bốn sketch và bảng đối chiếu. Trang **Prototype · SaigonBite** có bốn điểm bắt đầu. Chọn **Present** để bấm thử các nhánh được dựng sẵn.

## Luồng chính khoảng 2 phút

1. **UC13 · Hub admin** — Chọn `HUB_D1`. Chỉ ra **2/25** tải bếp và **3** đơn mở. Chọn **Archive hub → Confirm archive** để thấy hub vẫn `Active`. Theo A-02, tải bếp chỉ tính `Confirmed` và `Preparing`. Số đơn mở tính thêm `Placed` và `ReadyForPickup`.
2. **UC7 · Kitchen** — Chọn `ORD_1001 | Placed`, chọn **25 minutes**, bấm **Confirm ticket**. Tải bếp tăng lên **3/25**, số đơn mở vẫn là **3**.
3. **UC5 · Customer** — Chọn `ORD_1001`. Nhập ghi chú mới rồi bấm **Edit delivery details**. Trạng thái `Confirmed` cho sửa liên hệ giao hàng. Khung **Guard** cho biết quyền hủy không còn.
4. **UC7 → UC5** — Bấm **Start cooking**, rồi quay lại UC5. Khi đơn chuyển sang `Preparing`, trường ghi chú bị khóa.
5. **UC16 · Reports** — Chọn **Sales**, `HUB_D1`, từ **01/11/2026** đến **27/11/2026** như kịch bản báo cáo. Bấm **Generate report**. Kết quả là **430.000 VND** từ hai đơn `ORD_1003` và `ORD_1004`. Có thể chọn **Delivery Performance** để thấy trung bình **25 phút**. Trên giao diện, phạm vi mặc định đến 30/11 để khớp hình mẫu và cho cùng kết quả với dữ liệu demo.

## Trình diễn nhánh thay thế

- **UC5** — Reset, chọn `ORD_1001`, rồi chọn **Cancel order**. Nhập lý do và xác nhận. Đơn rời hàng đợi bếp, tải bếp giữ nguyên **2**, số đơn mở giảm xuống **2** và hoàn tiền mô phỏng ở trạng thái `PENDING`.
- **UC13** — Chọn `HUB_Q7` có **0** đơn mở và lưu trữ hub. Sang UC16, lọc **All hubs** để thấy đơn lịch sử `ORD_1006` vẫn xuất hiện.
- **UC13 → UC7** — Reset và đặt giới hạn tải của `HUB_D1` bằng **2**. Thử xác nhận `ORD_1001` ở UC7 để thấy phản hồi hết chỗ và đơn vẫn ở `Placed`.

## Phạm vi

Demo dùng dữ liệu mẫu và xử lý nghiệp vụ trong trình duyệt. Các màn hình chia sẻ dữ liệu trong một phiên. Nghiệp vụ đăng nhập, cơ sở dữ liệu và cổng thanh toán được mô phỏng. Những dữ liệu chi tiết chưa được liệt kê trong báo cáo, chẳng hạn địa chỉ hub và món ăn, được điền bằng dữ liệu hư cấu để minh họa.

Căn cứ là BRS/SRS §4.3.3–4.3.6 và §5.3, workbook kiểm thử, slide Part 3 và bốn hình giao diện mẫu.
