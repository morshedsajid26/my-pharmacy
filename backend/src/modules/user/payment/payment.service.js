import prisma from '../../../config/db.js';
import { getSslCommerz } from '../../../config/sslcommerz.js';

const verifySslPayment = async (tran_id, val_id) => {
  if (!tran_id) {
    throw new Error('Missing transaction ID');
  }
  const order = await prisma.onlineOrder.findUnique({
    where: { transactionId: tran_id },
  });
  if (!order) {
    throw new Error('Order not found for transaction');
  }
  if (order.paymentStatus === 'PAID') {
    return order;
  }
  if (!val_id) {
    throw new Error('Missing SSLCommerz validation ID');
  }

  const ssl = getSslCommerz();
  const validation = await ssl.validate(val_id);
  const validStatuses = ['VALID', 'VALIDATED'];

  if (
    !validation ||
    !validStatuses.includes(String(validation.status || '').toUpperCase()) ||
    validation.tran_id !== tran_id
  ) {
    throw new Error('Payment validation failed');
  }

  const validatedAmount = parseFloat(validation.amount || validation.currency_amount || 0);
  if (
    !Number.isFinite(validatedAmount) ||
    Math.abs(validatedAmount - Number(order.totalAmount || 0)) > 1
  ) {
    throw new Error('Validated payment amount does not match order total');
  }

  return await prisma.onlineOrder.update({
    where: { id: order.id },
    data: { paymentStatus: 'PAID' },
  });
};

export const handlePaymentSuccessService = async (tran_id, val_id) => {
  return await verifySslPayment(tran_id, val_id);
};

export const handlePaymentFailService = async (tran_id) => {
  if (tran_id) {
    await prisma.onlineOrder.updateMany({
      where: { transactionId: tran_id, paymentStatus: { not: 'PAID' } },
      data: { paymentStatus: 'FAILED' },
    });
  }
};

export const handlePaymentCancelService = async (tran_id) => {
  if (tran_id) {
    await prisma.onlineOrder.updateMany({
      where: {
        transactionId: tran_id,
        status: 'PENDING',
        paymentStatus: { not: 'PAID' },
      },
      data: {
        paymentStatus: 'UNPAID',
        status: 'CANCELLED',
      },
    });
  }
};

export const handlePaymentIpnService = async (tran_id, status, val_id) => {
  const normalizedStatus = String(status || '').toUpperCase();
  if (tran_id && (normalizedStatus === 'VALID' || normalizedStatus === 'VALIDATED')) {
    await verifySslPayment(tran_id, val_id);
  } else if (tran_id && normalizedStatus === 'FAILED') {
    await prisma.onlineOrder.updateMany({
      where: { transactionId: tran_id, paymentStatus: { not: 'PAID' } },
      data: { paymentStatus: 'FAILED' },
    });
  }
};
