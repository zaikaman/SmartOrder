-- ============================================================================
-- BƯỚC 2 (POST-DEPLOY): ĐẶT payment_method VỀ NULL CHO ĐƠN UNPAID VÀ FAILED
-- Áp dụng trên cơ sở dữ liệu booking_db SAU KHI bản mới đã thay thế hoàn toàn bản cũ.
-- Giữ nguyên phương thức và doanh thu của các đơn PAID cùng phiên VNPAY đang chờ.
-- Tương thích: MySQL 8.0.
-- ============================================================================

-- 1. Đối soát trước khi cập nhật
SELECT
    payment_status,
    payment_method,
    COUNT(*) AS order_count,
    COALESCE(SUM(total_amount), 0) AS sum_amount
FROM reservation_orders
GROUP BY payment_status, payment_method
ORDER BY payment_status, payment_method;

SELECT
    COUNT(*) AS active_vnpay_sessions
FROM reservation_orders
WHERE payment_status = 'UNPAID'
  AND vnp_txn_ref IS NOT NULL
  AND payment_expires_at IS NOT NULL
  AND payment_expires_at > UTC_TIMESTAMP(6);

-- 2. Chỉ đặt payment_method = NULL cho các đơn UNPAID và FAILED.
-- Không thay đổi các đơn PAID và giữ nguyên vnp_txn_ref, payment_expires_at của phiên VNPAY đang chờ.
UPDATE reservation_orders
SET payment_method = NULL
WHERE payment_status IN ('UNPAID', 'FAILED')
  AND payment_method IS NOT NULL;

-- 3. Đối soát sau khi cập nhật (kiểm tra tổng doanh thu, phương thức đơn PAID và phiên VNPAY đang chờ không đổi)
SELECT
    payment_status,
    payment_method,
    COUNT(*) AS order_count,
    COALESCE(SUM(total_amount), 0) AS sum_amount
FROM reservation_orders
GROUP BY payment_status, payment_method
ORDER BY payment_status, payment_method;

SELECT
    COUNT(*) AS remaining_invalid_rows
FROM reservation_orders
WHERE payment_status IN ('UNPAID', 'FAILED')
  AND payment_method IS NOT NULL;

SELECT
    COUNT(*) AS active_vnpay_sessions_after
FROM reservation_orders
WHERE payment_status = 'UNPAID'
  AND vnp_txn_ref IS NOT NULL
  AND payment_expires_at IS NOT NULL
  AND payment_expires_at > UTC_TIMESTAMP(6);
