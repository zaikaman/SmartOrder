package com.restaurant.booking.service;

import com.restaurant.booking.entity.OrderItem;
import com.restaurant.booking.entity.OrderStatus;
import com.restaurant.booking.entity.PaymentStatus;
import com.restaurant.booking.entity.ReservationOrder;
import jakarta.mail.Multipart;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EmailNotificationServiceTest {

    @Mock
    private JavaMailSender mailSender;

    @InjectMocks
    private EmailNotificationService emailNotificationService;

    @Test
    @DisplayName("Gửi email xác nhận đặt bàn thành công khi paymentMethod còn trống và giữ tổng tiền dự kiến")
    void sendConfirmationEmailWithNullPaymentMethod() throws Exception {
        ReflectionTestUtils.setField(emailNotificationService, "fromEmail", "bepviet@example.com");
        MimeMessage mimeMessage = new MimeMessage((Session) null);
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);

        ReservationOrder order = ReservationOrder.builder()
                .orderCode("BV261209TEST")
                .customerName("Nguyễn Văn An")
                .customerEmail("an@example.com")
                .customerPhone("0901234567")
                .tableNumber("T02")
                .reservationTime(Instant.parse("2026-12-10T11:30:00Z"))
                .partySize(4)
                .totalAmount(new BigDecimal("350000"))
                .status(OrderStatus.PENDING)
                .paymentMethod(null)
                .paymentStatus(PaymentStatus.UNPAID)
                .build();
        order.setItems(List.of(OrderItem.builder()
                .order(order)
                .menuItemId(1L)
                .menuItemName("Cơm niêu Bếp Việt")
                .unitPrice(new BigDecimal("175000"))
                .quantity(2)
                .subtotal(new BigDecimal("350000"))
                .build()));

        boolean sent = emailNotificationService.sendReservationConfirmationEmail(order);

        assertThat(sent).isTrue();
        verify(mailSender).send(mimeMessage);

        Object content = mimeMessage.getContent();
        String html = extractHtml(content);
        assertThat(html).contains("Thanh toán sau khi dùng bữa");
        assertThat(html).contains("Tổng tiền dự kiến:");
        assertThat(html).contains("350.000");
    }

    private String extractHtml(Object content) throws Exception {
        if (content instanceof String s) {
            return s;
        }
        if (content instanceof Multipart multipart) {
            for (int i = 0; i < multipart.getCount(); i++) {
                String extracted = extractHtml(multipart.getBodyPart(i).getContent());
                if (!extracted.isEmpty()) {
                    return extracted;
                }
            }
        }
        return "";
    }
}
