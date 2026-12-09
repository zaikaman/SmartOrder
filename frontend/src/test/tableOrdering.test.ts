import { describe, expect, it } from 'vitest';
import { getTableCheckInOrders, getTableOrderTarget } from '../utils/tableOrdering';

const now = Date.parse('2026-12-09T10:00:00Z');
const reservation = {
  id: 25,
  tableId: 7,
  status: 'CONFIRMED',
  paymentStatus: 'UNPAID',
  reservationTime: '2026-12-09T07:00:00Z',
} as const;
const checkedIn = { ...reservation, checkedInAt: '2026-12-09T07:05:00Z' };

describe('Gọi món theo đơn đặt bàn', () => {
  it('yêu cầu xác nhận nhận bàn cho đơn được chọn dù giờ hẹn đã qua hơn hai giờ', () => {
    expect(getTableOrderTarget([reservation], 7, '25', now)).toMatchObject({ kind: 'blocked' });
  });

  it('thêm vào đúng đơn đã nhận bàn khi vào từ lịch sử hoặc quét QR', () => {
    const orders = [{ ...reservation, id: 26, reservationTime: '2026-12-09T11:15:00Z' }, checkedIn];
    expect(getTableOrderTarget(orders, 7, '25', now)).toEqual({ kind: 'append', order: checkedIn });
    expect(getTableOrderTarget(orders, 7, null, now)).toEqual({ kind: 'append', order: checkedIn });
  });

  it('giữ đích gọi món cho đơn cũ đã chuyển vào bếp dù thiếu thời điểm nhận bàn', () => {
    const legacyOrder = { ...reservation, status: 'PREPARING' } as const;
    expect(getTableOrderTarget([legacyOrder], 7, null, now)).toEqual({ kind: 'append', order: legacyOrder });
  });

  it('chặn mã đơn ngoài danh sách, sai bàn hoặc đã kết thúc mà không tạo đơn thay thế', () => {
    expect(getTableOrderTarget([], 7, '25', now)).toMatchObject({ kind: 'blocked' });
    expect(getTableOrderTarget([checkedIn], 8, '25', now)).toMatchObject({ kind: 'blocked' });
    expect(getTableOrderTarget([{ ...checkedIn, status: 'COMPLETED' }], 7, '25', now))
      .toMatchObject({ kind: 'blocked' });
    expect(getTableOrderTarget([{ ...checkedIn, status: 'CANCELLED' }], 7, '25', now))
      .toMatchObject({ kind: 'blocked' });
  });

  it('chặn gọi thêm vào đơn đang thanh toán mà không chuyển sang tạo đơn mới', () => {
    const paying = { ...checkedIn, status: 'SERVED', paymentExpiresAt: '2026-12-09T10:10:00Z' } as const;
    expect(getTableOrderTarget([paying], 7, '25', now)).toMatchObject({ kind: 'blocked' });
    expect(getTableOrderTarget([paying], 7, null, now)).toMatchObject({ kind: 'blocked' });
  });

  it('giữ luồng tạo đơn cho khách quét QR khi chưa có đơn phù hợp', () => {
    expect(getTableOrderTarget([checkedIn], 8, null, now)).toEqual({ kind: 'create' });
  });
});

describe('Nhận bàn trên sơ đồ bàn', () => {
  it('liệt kê đúng các đơn đã xác nhận đến giờ của bàn theo thứ tự giờ hẹn', () => {
    const nextOrder = { ...reservation, id: 26, reservationTime: '2026-12-09T10:05:00Z' };
    expect(getTableCheckInOrders([
      nextOrder,
      { ...reservation, id: 27, reservationTime: '2026-12-09T10:06:00Z' },
      { ...reservation, id: 28, tableId: 8 },
      { ...reservation, id: 29, status: 'PENDING' },
      { ...checkedIn, id: 30 },
      reservation,
    ], 7, now)).toEqual([reservation, nextOrder]);
  });
});
