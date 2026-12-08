-- ============================================================================
-- BƯỚC 1 (PRE-DEPLOY): CHO PHÉP CỘT payment_method NHẬN GIÁ TRỊ NULL
-- Áp dụng trên cơ sở dữ liệu booking_db TRƯỚC KHI CI/CD triển khai bản mới.
-- Tương thích: MySQL 8.0.
-- ============================================================================

-- 1. Kiểm tra kiểu cột hiện có của payment_method để bảo toàn đúng COLUMN_TYPE
SELECT
    COLUMN_NAME,
    COLUMN_TYPE,
    IS_NULLABLE,
    COLUMN_DEFAULT
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'reservation_orders'
  AND COLUMN_NAME = 'payment_method';

-- 2. Cho phép payment_method nhận NULL và giữ nguyên kiểu cột hiện có (mặc định Hibernate là VARCHAR(20)).
-- Lưu ý: Nếu kết quả truy vấn ở bước 1 trả về kiểu khác (ví dụ ENUM('VNPAY','CASH')),
-- hãy thay VARCHAR(20) bên dưới bằng đúng COLUMN_TYPE hiện tại trước khi chạy.
ALTER TABLE reservation_orders
    MODIFY COLUMN payment_method VARCHAR(20) NULL DEFAULT NULL;

-- 3. Xác nhận cột đã chuyển sang NULLABLE
SELECT
    COLUMN_NAME,
    COLUMN_TYPE,
    IS_NULLABLE,
    COLUMN_DEFAULT
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'reservation_orders'
  AND COLUMN_NAME = 'payment_method';
