import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  X,
  Copy,
  Check,
  ExternalLink,
  CheckCircle2,
  FileText,
  RotateCw,
  Ban,
  QrCode,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { ReservationOrder } from '../../types';

interface StaffVnPayQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  paymentUrl: string;
  order: ReservationOrder | null;
  onRefreshStatus: () => Promise<void>;
  onRegenerateQr: (order: ReservationOrder) => Promise<void>;
  onCancelPendingVnPay: (orderId: number) => Promise<void>;
  onOpenInvoice: (order: ReservationOrder) => void;
  regenerating?: boolean;
  cancelling?: boolean;
  refreshing?: boolean;
}

export const StaffVnPayQrModal: React.FC<StaffVnPayQrModalProps> = ({
  isOpen,
  onClose,
  paymentUrl,
  order,
  onRefreshStatus,
  onRegenerateQr,
  onCancelPendingVnPay,
  onOpenInvoice,
  regenerating = false,
  cancelling = false,
  refreshing = false,
}) => {
  const [copied, setCopied] = useState(false);
  const onCloseRef = useRef(onClose);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Khóa cuộn màn hình nền và đóng modal khi nhấn Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    setCopied(false);
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, [paymentUrl, isOpen]);

  if (!isOpen || !order) return null;

  const isPaid = order.paymentStatus === 'PAID';
  const isPaidByCash = isPaid && order.paymentMethod === 'CASH';
  const isCancelled = order.status === 'CANCELLED';
  const isFailed = !isPaid && !isCancelled && order.paymentStatus === 'FAILED';
  const isLocalReturnUrl =
    paymentUrl.includes('localhost') || paymentUrl.includes('127.0.0.1');

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(paymentUrl);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      alert('Không thể tự động sao chép liên kết. Vui lòng thử lại.');
    }
  };

  const formattedAmount = new Intl.NumberFormat('vi-VN').format(order.totalAmount);

  const headerTitle = isPaid
    ? isPaidByCash
      ? 'Đã Thanh Toán Tiền Mặt'
      : order.paymentMethod === 'VNPAY'
        ? 'Thanh Toán VNPAY Thành Công'
        : 'Đã Thanh Toán'
    : isCancelled
      ? 'Đơn Hàng Đã Bị Hủy'
      : isFailed
        ? 'Giao Dịch VNPAY Không Thành Công'
        : 'Quét Mã Thanh Toán VNPAY';

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-vnpay-qr-title"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md bg-white rounded-3xl border border-[#e8dbce] shadow-2xl overflow-hidden my-auto">
        {/* Phần đầu Modal */}
        <div className="px-6 py-4 bg-[#faf7f2] border-b border-[#e8dbce] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#6d492f] text-white flex items-center justify-center">
              <QrCode className="w-4 h-4 text-[#d7bda0]" />
            </div>
            <div>
              <h2
                id="staff-vnpay-qr-title"
                className="font-serif text-base font-bold text-[#462c1a]"
              >
                {headerTitle}
              </h2>
              <p className="text-[11px] text-[#7d6756]">
                Đơn #{order.orderCode} - {order.tableNumber}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#7d6756] hover:text-[#462c1a] hover:bg-[#e8dbce]/50 transition"
            aria-label="Đóng hộp thoại"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nội dung Modal */}
        <div className="p-6 space-y-5">
          {isPaid ? (
            <div className="text-center space-y-4 py-2">
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-1">
                <p className="font-serif text-xl font-bold text-[#462c1a]">
                  Đã Nhận Thanh Toán
                </p>
                <p className="text-xs text-[#7d6756]">
                  {isPaidByCash
                    ? 'Đơn hàng đã được xác nhận thu tiền mặt tại quầy và hoàn tất.'
                    : order.paymentMethod === 'VNPAY'
                      ? 'Khách hàng đã hoàn tất thanh toán qua cổng VNPAY. Đơn hàng đã hoàn tất và bàn đã được cập nhật.'
                      : 'Đơn hàng đã hoàn tất thanh toán và bàn đã được cập nhật.'}
                </p>
              </div>

              <div className="bg-[#faf7f2] border border-[#e8dbce] rounded-2xl p-4 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-[#7d6756]">Số tiền đã thu:</span>
                  <span className="font-serif text-base font-bold text-emerald-700">
                    {formattedAmount} đ
                  </span>
                </div>
                {order.vnpTransactionNo && (
                  <div className="flex justify-between items-center pt-2 border-t border-[#e8dbce]/70">
                    <span className="text-[#7d6756]">Mã GD VNPAY:</span>
                    <span className="font-mono font-semibold text-[#462c1a]">
                      {order.vnpTransactionNo}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenInvoice(order);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#6d492f] hover:bg-[#533722] text-white text-xs font-bold flex items-center justify-center gap-2 transition shadow-sm"
                >
                  <FileText className="w-4 h-4" />
                  <span>Xem & In Hóa Đơn PDF</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#f3ece3] hover:bg-[#e8dcce] text-[#462c1a] text-xs font-bold transition"
                >
                  Đóng
                </button>
              </div>
            </div>
          ) : isCancelled ? (
            <div className="text-center space-y-4 py-2">
              <div className="w-16 h-16 mx-auto rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
                <AlertCircle className="w-9 h-9" />
              </div>
              <div className="space-y-1">
                <p className="font-serif text-xl font-bold text-[#462c1a]">
                  Đơn Hàng Đã Hủy
                </p>
                <p className="text-xs text-[#7d6756]">
                  Đơn hàng này đã chuyển sang trạng thái hủy và không thể tiếp tục thanh toán.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 px-4 rounded-xl bg-[#f3ece3] hover:bg-[#e8dcce] text-[#462c1a] text-xs font-bold transition"
              >
                Đóng
              </button>
            </div>
          ) : isFailed ? (
            <div className="text-center space-y-4 py-2">
              <div className="w-16 h-16 mx-auto rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
                <AlertCircle className="w-9 h-9" />
              </div>
              <div className="space-y-1">
                <p className="font-serif text-xl font-bold text-[#462c1a]">
                  Khách Hủy Hoặc Giao Dịch Lỗi
                </p>
                <p className="text-xs text-[#7d6756]">
                  Giao dịch VNPAY vừa rồi không hoàn tất. Bạn có thể tạo mã QR mới cho khách quét lại hoặc đóng hộp thoại để thu tiền mặt tại quầy.
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  disabled={regenerating}
                  onClick={() => onRegenerateQr(order)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#6d492f] hover:bg-[#533722] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 transition shadow-sm"
                >
                  <QrCode className="w-4 h-4" />
                  <span>{regenerating ? 'Đang tạo mã QR mới...' : 'Tạo Mã QR Mới'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#f3ece3] hover:bg-[#e8dcce] text-[#462c1a] text-xs font-bold transition"
                >
                  Đóng Để Chọn Cách Khác
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="text-center space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7d6756]">
                  Tổng số tiền thanh toán
                </span>
                <div className="font-serif text-2xl font-black text-[#b84a28]">
                  {formattedAmount} đ
                </div>
                <p className="text-xs text-[#7d6756]">
                  Đưa mã QR này để khách quét bằng điện thoại và xác nhận thanh toán trên cổng VNPAY.
                </p>
              </div>

              {/* Khung mã QR */}
              <div className="flex justify-center">
                <div className="p-4 bg-white rounded-2xl border-2 border-[#e8dbce] shadow-inner">
                  <QRCodeSVG
                    value={paymentUrl}
                    size={216}
                    level="M"
                    bgColor="#ffffff"
                    fgColor="#2b1b10"
                  />
                </div>
              </div>

              {/* Trạng thái chờ realtime */}
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="font-medium">Đang chờ thanh toán VNPAY</span>
                </div>
                <button
                  type="button"
                  onClick={onRefreshStatus}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 hover:text-amber-950 underline disabled:opacity-50"
                >
                  <RotateCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>Kiểm tra</span>
                </button>
              </div>

              {isLocalReturnUrl && (
                <p className="text-[11px] text-[#7d6756] bg-[#faf7f2] border border-[#e8dbce] rounded-xl px-3 py-2">
                  Lưu ý môi trường cục bộ: liên kết trả về đang trỏ tới localhost. Nếu thử nghiệm trên một máy, hãy dùng nút mở cổng thanh toán bên dưới.
                </p>
              )}

              {/* Hành động hỗ trợ tại quầy */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="py-2.5 px-3 rounded-xl border border-[#e8dbce] bg-[#faf7f2] hover:bg-[#f3ece3] text-[#462c1a] text-xs font-bold flex items-center justify-center gap-1.5 transition"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Đã sao chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Sao chép link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => window.open(paymentUrl, '_blank', 'noopener,noreferrer')}
                  className="py-2.5 px-3 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Mở trên máy này</span>
                </button>
              </div>

              <div className="pt-2 border-t border-[#f0e6dc]">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => onCancelPendingVnPay(order.id)}
                  className="w-full py-2.5 px-3 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>
                    {cancelling
                      ? 'Đang hủy phiên chờ...'
                      : 'Khách đổi tiền mặt / Hủy chờ VNPAY'}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
