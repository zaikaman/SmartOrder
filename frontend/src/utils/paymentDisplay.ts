import { PaymentMethod, ReservationOrder } from '../types';

/**
 * Kiểm tra đơn đã phục vụ có đang trong phiên chờ thanh toán VNPAY còn hiệu lực hay không.
 */
export function isVnPaySessionActive(
  order: Pick<ReservationOrder, 'status' | 'paymentStatus' | 'paymentExpiresAt'>,
  nowMs: number = Date.now(),
): boolean {
  return (
    order.status === 'SERVED' &&
    order.paymentStatus === 'UNPAID' &&
    Boolean(order.paymentExpiresAt && Date.parse(order.paymentExpiresAt) > nowMs)
  );
}

/**
 * Trả về nhãn phương thức thanh toán thực tế khi đơn đã thu tiền thành công.
 */
export function getPaidMethodLabel(
  paymentMethod: PaymentMethod | null | undefined,
  variant: 'short' | 'staff' = 'short',
): string {
  if (paymentMethod === 'VNPAY') {
    return variant === 'staff' ? 'Cổng VNPAY' : 'VNPAY';
  }
  if (paymentMethod === 'CASH') {
    return variant === 'staff' ? 'Tiền mặt tại quầy' : 'Tiền mặt';
  }
  return 'Chưa xác định';
}
