import prisma from '../../../config/db.js';
import { getSslCommerz } from '../../../config/sslcommerz.js';
import {
  parseCoordsFromAddress,
  calculateRoadDistanceKm,
} from '../../../utils/distance.js';

export const createOnlineOrderService = async (
  customer,
  { items, notes, deliveryAddress, paymentMethod = 'COD' },
  baseUrl = ''
) => {
  const preSettings = await prisma.storefrontSetting.findUnique({
    where: { id: 'settings' },
  });
  const customerCoords = parseCoordsFromAddress(deliveryAddress);
  let preComputedRoadKm = null;
  if (
    customerCoords &&
    preSettings?.storeLat != null &&
    preSettings?.storeLng != null
  ) {
    preComputedRoadKm = await calculateRoadDistanceKm(
      Number(preSettings.storeLat),
      Number(preSettings.storeLng),
      customerCoords.lat,
      customerCoords.lng
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    const settings = (await tx.storefrontSetting.findUnique({
      where: { id: 'settings' },
      include: { discountTiers: true },
    })) || {
      minOrderForFreeDelivery: 500,
      deliveryCharge: 20,
      deliveryChargePerKm: 5,
      storeLat: null,
      storeLng: null,
      discountTiers: [],
    };

    const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
    const orderNo = `ORD-${Date.now().toString().slice(-6)}-${randomStr}`;
    const transactionId = paymentMethod === 'SSLCOMMERZ' ? `TXN-${Date.now()}-${randomStr}` : null;

    let subtotal = 0;
    const orderItemsToCreate = [];

    for (const cartItem of items) {
      const medicine = await tx.medicine.findUnique({
        where: { id: cartItem.id || cartItem.medicineId },
      });

      if (!medicine) {
        throw new Error(`Medicine ${cartItem.name || 'item'} not found`);
      }

      if (medicine.stock < cartItem.quantity) {
        throw new Error(`Insufficient stock for ${medicine.name}. Only ${medicine.stock} left.`);
      }

      const discountPercent = Number(medicine.onlineDiscountPercent) || 0;
      const unitPrice = discountPercent > 0 
        ? parseFloat((medicine.sellingPrice * (1 - discountPercent / 100)).toFixed(2))
        : medicine.sellingPrice;
      const itemTotal = parseFloat((unitPrice * cartItem.quantity).toFixed(2));
      subtotal += itemTotal;

      orderItemsToCreate.push({
        medicineId: medicine.id,
        quantity: cartItem.quantity,
        unitPrice,
        totalPrice: itemTotal,
      });
    }

    let deliveryCharge = 0;
    const minFreeOrder = Number(settings.minOrderForFreeDelivery) || 500;
    if (subtotal > 0 && subtotal < minFreeOrder) {
      const perKmRate = Number(settings.deliveryChargePerKm ?? 5);
      if (preComputedRoadKm !== null && perKmRate > 0) {
        deliveryCharge = Math.max(perKmRate, Math.round(preComputedRoadKm * perKmRate));
      } else {
        deliveryCharge = Number(settings.deliveryCharge ?? 20);
      }
    }
    // Overall order-threshold percentage discount (applied on subtotal after per-product discounts)
    const validTiers = (settings.discountTiers || [])
      .map((t) => ({
        threshold: Number(t.threshold) || 0,
        percent: Number(t.percent) || 0,
      }))
      .filter((t) => t.threshold > 0 && t.percent > 0)
      .sort((a, b) => b.threshold - a.threshold);

    const matchedTier = validTiers.find((t) => subtotal >= t.threshold);
    const discount = matchedTier
      ? Number(Math.min(subtotal, (subtotal * Math.min(100, matchedTier.percent)) / 100).toFixed(2))
      : 0;

    const totalAmount = Number(Math.max(0, subtotal + deliveryCharge - discount).toFixed(2));

    const order = await tx.onlineOrder.create({
      data: {
        orderNo,
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
        address: deliveryAddress.trim(),
        notes: notes || '',
        subtotal,
        deliveryCharge,
        discount,
        totalAmount,
        status: 'PENDING',
        paymentMethod,
        paymentStatus: 'UNPAID',
        transactionId,
        items: { create: orderItemsToCreate },
      },
    });

    return {
      order,
      orderNo: order.orderNo,
      totalAmount: order.totalAmount,
      transactionId: order.transactionId,
      customerName: order.customerName,
      customerEmail: customer.email || 'customer@pharmacy.com',
      customerPhone: order.customerPhone,
      customerAddress: order.address,
    };
  });

  if (paymentMethod === 'SSLCOMMERZ') {
    const backendUrl =
      process.env.BACKEND_URL || baseUrl || `http://localhost:${process.env.PORT || 5000}`;
    const sslData = {
      total_amount: result.totalAmount,
      currency: 'BDT',
      tran_id: result.transactionId,
      success_url: `${backendUrl}/api/user/payment/success`,
      fail_url: `${backendUrl}/api/user/payment/fail`,
      cancel_url: `${backendUrl}/api/user/payment/cancel`,
      ipn_url: `${backendUrl}/api/user/payment/ipn`,
      shipping_method: 'Courier',
      product_name: 'Medicines',
      product_category: 'Healthcare',
      product_profile: 'general',
      cus_name: result.customerName,
      cus_email: result.customerEmail,
      cus_add1: result.customerAddress,
      cus_city: 'Dhaka',
      cus_state: 'Dhaka',
      cus_postcode: '1200',
      cus_country: 'Bangladesh',
      cus_phone: result.customerPhone,
      ship_name: result.customerName,
      ship_add1: result.customerAddress,
      ship_city: 'Dhaka',
      ship_state: 'Dhaka',
      ship_postcode: 1200,
      ship_country: 'Bangladesh',
    };

    const ssl = getSslCommerz();
    const apiResponse = await ssl.init(sslData);

    if (apiResponse?.GatewayPageURL) {
      return {
        success: true,
        gatewayUrl: apiResponse.GatewayPageURL,
        orderNo: result.orderNo,
        totalAmount: result.totalAmount,
      };
    } else {
      throw new Error('Failed to initialize payment gateway.');
    }
  }

  return { success: true, message: 'Order placed successfully', data: result.order };
};

export const getCustomerOrdersService = async (customerId) => {
  return await prisma.onlineOrder.findMany({
    where: { customerId },
    include: {
      assignedStaff: {
        select: { name: true, phone: true },
      },
      items: {
        include: {
          medicine: { select: { name: true, company: true, category: true, image: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
};

export const getCustomerStatsService = async (customerId) => {
  const [orders, prescriptions] = await Promise.all([
    prisma.onlineOrder.findMany({ where: { customerId } }),
    prisma.prescriptionOrder.count({ where: { customerId } }),
  ]);

  const totalOrders = orders.length;
  const totalSpent = orders
    .filter((o) => !['CANCELLED', 'REJECTED'].includes(String(o.status || '').toUpperCase()))
    .reduce((sum, order) => sum + order.totalAmount, 0);
  const pendingOrders = orders.filter((o) =>
    ['PENDING', 'ACCEPTED', 'PACKED', 'SHIPPED', 'PROCESSING'].includes(o.status)
  ).length;

  return {
    totalOrders,
    totalSpent,
    pendingOrders,
    totalPrescriptions: prescriptions,
  };
};

export const retryOrderPaymentService = async (customer, orderId, baseUrl = '') => {
  const existingOrder = await prisma.onlineOrder.findFirst({
    where: { id: orderId, customerId: customer.id },
  });

  if (!existingOrder) {
    throw new Error('Order not found');
  }
  if (existingOrder.paymentStatus === 'PAID') {
    throw new Error('Order is already paid');
  }
  if (['DELIVERED', 'REJECTED', 'CANCELLED'].includes(String(existingOrder.status || '').toUpperCase())) {
    throw new Error('Payment cannot be retried for this order');
  }

  const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
  const transactionId = `TXN-${Date.now()}-${randomStr}`;

  const updatedOrder = await prisma.onlineOrder.update({
    where: { id: existingOrder.id },
    data: {
      paymentMethod: 'SSLCOMMERZ',
      paymentStatus: 'UNPAID',
      transactionId,
    },
  });

  const backendUrl =
    process.env.BACKEND_URL || baseUrl || `http://localhost:${process.env.PORT || 5000}`;

  const sslData = {
    total_amount: updatedOrder.totalAmount,
    currency: 'BDT',
    tran_id: updatedOrder.transactionId,
    success_url: `${backendUrl}/api/user/payment/success`,
    fail_url: `${backendUrl}/api/user/payment/fail`,
    cancel_url: `${backendUrl}/api/user/payment/cancel`,
    ipn_url: `${backendUrl}/api/user/payment/ipn`,
    shipping_method: 'Courier',
    product_name: 'Medicines',
    product_category: 'Healthcare',
    product_profile: 'general',
    cus_name: updatedOrder.customerName,
    cus_email: customer.email || 'customer@pharmacy.com',
    cus_add1: updatedOrder.address,
    cus_city: 'Dhaka',
    cus_state: 'Dhaka',
    cus_postcode: '1200',
    cus_country: 'Bangladesh',
    cus_phone: updatedOrder.customerPhone,
    ship_name: updatedOrder.customerName,
    ship_add1: updatedOrder.address,
    ship_city: 'Dhaka',
    ship_state: 'Dhaka',
    ship_postcode: 1200,
    ship_country: 'Bangladesh',
  };

  const ssl = getSslCommerz();
  const apiResponse = await ssl.init(sslData);

  if (!apiResponse?.GatewayPageURL) {
    throw new Error('Failed to initialize payment gateway.');
  }

  return {
    success: true,
    gatewayUrl: apiResponse.GatewayPageURL,
    orderNo: updatedOrder.orderNo,
    totalAmount: updatedOrder.totalAmount,
  };
};

export const cancelCustomerOrderService = async (customerId, orderId) => {
  const existingOrder = await prisma.onlineOrder.findFirst({
    where: { id: orderId, customerId },
  });

  if (!existingOrder) {
    throw new Error('Order not found');
  }
  if (String(existingOrder.status || '').toUpperCase() !== 'PENDING') {
    throw new Error('Only pending orders can be cancelled');
  }
  if (existingOrder.paymentStatus === 'PAID') {
    throw new Error('Paid orders cannot be cancelled directly. Please contact pharmacy support.');
  }

  return await prisma.onlineOrder.update({
    where: { id: existingOrder.id },
    data: { status: 'CANCELLED' },
  });
};
