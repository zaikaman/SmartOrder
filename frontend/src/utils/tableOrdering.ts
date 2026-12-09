import type { ReservationOrder } from '../types';
import { isVnPaySessionActive } from './paymentDisplay';

const RESERVATION_WINDOW_MS = 2 * 60 * 60_000;
const EARLY_CHECK_IN_MS = 5 * 60_000;

type TableOrder = Pick<ReservationOrder, 'id' | 'tableId' | 'status' | 'checkedInAt' | 'reservationTime' | 'paymentStatus' | 'paymentExpiresAt'>;

export function isDiningOrder(order: Pick<TableOrder, 'status' | 'checkedInAt'>): boolean {
  return (order.status === 'CONFIRMED' && Boolean(order.checkedInAt))
    || order.status === 'PREPARING' || order.status === 'SERVED';
}

export function isCurrentReservation(order: Pick<TableOrder, 'status' | 'reservationTime'>, now = Date.now()): boolean {
  return (order.status === 'PENDING' || order.status === 'CONFIRMED')
    && Math.abs(now - Date.parse(order.reservationTime)) <= RESERVATION_WINDOW_MS;
}

export function getTableCheckInOrders<T extends TableOrder>(orders: readonly T[], tableId: number, now = Date.now()): T[] {
  return orders.filter((order) => order.tableId === tableId && order.status === 'CONFIRMED'
    && !order.checkedInAt && order.paymentStatus !== 'PAID'
    && Date.parse(order.reservationTime) <= now + EARLY_CHECK_IN_MS)
    .sort((first, second) => Date.parse(first.reservationTime) - Date.parse(second.reservationTime));
}

type TableOrderTarget = { kind: 'append'; order: TableOrder } | { kind: 'create' } | { kind: 'blocked'; message: string };

/** Chọn đích từ danh sách đơn của tài khoản hiện tại. Máy chủ kiểm tra lại khi ghi món. */
export function getTableOrderTarget(
  orders: readonly TableOrder[], tableId: number, orderId: string | null, now = Date.now(),
): TableOrderTarget {
  const tableOrders = orders.filter((order) => order.tableId === tableId);
  const order = orderId === null
    ? tableOrders.find((candidate) => candidate.paymentStatus !== 'PAID' && isDiningOrder(candidate))
      ?? tableOrders.find((candidate) => isCurrentReservation(candidate, now))
    : tableOrders.find((candidate) => String(candidate.id) === orderId);

  if (!order && orderId === null) return { kind: 'create' };
  if (!order) return { kind: 'blocked', message: 'Không tìm thấy đơn đặt bàn này trong tài khoản của bạn.' };
  if (order.paymentStatus === 'PAID' || order.status === 'COMPLETED' || order.status === 'CANCELLED') {
    return { kind: 'blocked', message: 'Đơn này đã kết thúc hoặc đã thanh toán.' };
  }
  if (isVnPaySessionActive(order, now)) {
    return { kind: 'blocked', message: 'Đơn đang chờ thanh toán VNPAY. Vui lòng hoàn tất giao dịch hoặc nhờ nhân viên hủy phiên chờ.' };
  }
  if (order.status === 'PENDING') {
    return { kind: 'blocked', message: 'Đơn đặt bàn đang chờ nhân viên xác nhận.' };
  }
  if (!isDiningOrder(order)) {
    return { kind: 'blocked', message: 'Vui lòng nhờ nhân viên xác nhận bạn đã nhận bàn trước khi gửi món.' };
  }
  return { kind: 'append', order };
}
