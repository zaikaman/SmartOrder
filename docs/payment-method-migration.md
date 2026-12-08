# Hướng Dẫn Vận Hành Chuyển Dữ Liệu `payment_method` (MySQL trên Oracle Cloud VM)

Tài liệu này mô tả quy trình nâng cấp cơ sở dữ liệu `booking_db` cho thay đổi luồng thanh toán: chỉ ghi nhận `payment_method` (`CASH` hoặc `VNPAY`) sau khi đơn hàng thu tiền thành công, còn đơn chưa thanh toán hoặc thất bại giữ `payment_method = NULL`.

## 1. Phạm vi và nguyên tắc an toàn

- **Cơ sở dữ liệu tác động**: chỉ thực hiện trên `booking_db` (bảng `reservation_orders`). Không thay đổi `auth_db` và `catalog_db`.
- **Hệ quản trị hỗ trợ**: MySQL 8.0 trên Oracle Cloud VM.
- **Bảo toàn dữ liệu**:
  - Giữ nguyên toàn bộ đơn `PAID` (`payment_method`, `total_amount`, `paid_at`, `vnp_txn_ref`, `vnp_transaction_no`).
  - Giữ nguyên thông tin phiên VNPAY đang chờ (`vnp_txn_ref`, `payment_expires_at`, `payment_status`, `status`).
  - Chỉ đặt `payment_method = NULL` cho các đơn có `payment_status IN ('UNPAID', 'FAILED')` sau khi phiên bản mới đã thay thế hoàn toàn phiên bản cũ.

## 2. Thứ tự triển khai chuẩn cùng CI/CD

### Bước 1: Sao lưu và ghi nhận số liệu đối soát trước nâng cấp

1. Tạo snapshot / backup cho `booking_db` bằng `mysqldump --single-transaction`.
2. Chạy truy vấn đối soát để lưu lại làm mốc kiểm tra:

```sql
SELECT
    COUNT(*) AS paid_orders,
    COALESCE(SUM(CASE WHEN status = 'COMPLETED' AND payment_status = 'PAID' THEN total_amount ELSE 0 END), 0) AS total_revenue,
    SUM(CASE WHEN payment_status = 'PAID' AND payment_method = 'CASH' THEN 1 ELSE 0 END) AS paid_cash_orders,
    SUM(CASE WHEN payment_status = 'PAID' AND payment_method = 'VNPAY' THEN 1 ELSE 0 END) AS paid_vnpay_orders
FROM reservation_orders;

SELECT id, order_code, vnp_txn_ref, payment_expires_at
FROM reservation_orders
WHERE payment_status = 'UNPAID'
  AND vnp_txn_ref IS NOT NULL
  AND payment_expires_at IS NOT NULL
  AND payment_expires_at > UTC_TIMESTAMP(6);
```

### Bước 2: Chạy SQL Pre-deploy (TRƯỚC khi CI/CD triển khai bản mới)

Thực thi tệp [001_nullable_payment_method_pre_deploy.sql](../backend/mysql/migrations/001_nullable_payment_method_pre_deploy.sql) trên `booking_db`.

- Kiểm tra `COLUMN_TYPE` hiện tại của `reservation_orders.payment_method` (mặc định do Hibernate tạo là `varchar(20)`).
- Nếu môi trường thực tế đang dùng kiểu khác (chẳng hạn `enum('VNPAY','CASH')`), giữ nguyên đúng kiểu cột đó và chỉ đổi `NOT NULL` sang `NULL DEFAULT NULL`:

```sql
ALTER TABLE reservation_orders
    MODIFY COLUMN payment_method VARCHAR(20) NULL DEFAULT NULL;
```

**Lý do phải chạy trước CI/CD**: phiên bản ứng dụng cũ vẫn hoạt động bình thường vì cột vẫn nhận `'VNPAY'` và `'CASH'`, trong khi phiên bản mới cần cột cho phép `NULL` ngay khi tiếp nhận đơn đầu tiên.

### Bước 3: Triển khai bản mới qua CI/CD

1. Chờ bước 2 hoàn tất và xác nhận `IS_NULLABLE = 'YES'`.
2. Đẩy/merge mã nguồn lên `main` để CI/CD chạy `npm run verify` và triển khai `booking-order-service` cùng `frontend` bản mới.
3. Xác nhận các container/instance bản cũ đã dừng hẳn và toàn bộ traffic đã đi qua bản mới.

### Bước 4: Chạy SQL Post-deploy (SAU khi bản mới thay thế bản cũ)

Thực thi tệp [002_clear_unpaid_failed_payment_method_post_deploy.sql](../backend/mysql/migrations/002_clear_unpaid_failed_payment_method_post_deploy.sql) trên `booking_db`.

Câu lệnh chính:

```sql
UPDATE reservation_orders
SET payment_method = NULL
WHERE payment_status IN ('UNPAID', 'FAILED')
  AND payment_method IS NOT NULL;
```

**Lý do phải chạy sau khi bản mới thay thế bản cũ**: tránh tình huống bản cũ còn đang chạy đọc phải `payment_method = NULL` hoặc tiếp tục ghi mặc định `'VNPAY'`/`'CASH'` vào các đơn mới.

### Bước 5: Đối soát sau chuyển đổi

Chạy lại các truy vấn đối soát ở Bước 1 và kiểm tra các tiêu chí:

1. `total_revenue`, `paid_orders`, `paid_cash_orders` và `paid_vnpay_orders` khớp tuyệt đối với trước nâng cấp.
2. Không còn bản ghi nào có `payment_status IN ('UNPAID', 'FAILED') AND payment_method IS NOT NULL`.
3. Tất cả phiên VNPAY đang chờ trước thời điểm nâng cấp vẫn còn nguyên `vnp_txn_ref` và `payment_expires_at`; khách quét QR cũ vẫn hoàn tất callback bình thường và được ghi `payment_method = 'VNPAY'`.

## 3. Lưu ý khi hoàn tác (Rollback)

- Không chạy lại ràng buộc `NOT NULL` nếu đã phát sinh đơn mới có `payment_method IS NULL` trong bản mới.
- Nếu buộc phải quay về bản ứng dụng cũ sau khi đã có đơn `payment_method IS NULL`, cần tạm điền giá trị tạm cho các đơn đang mở trước khi đưa bản cũ lên lại hoặc khôi phục từ snapshot ở Bước 1 (chỉ dùng trong tình huống khẩn cấp để tránh mất giao dịch mới phát sinh).
