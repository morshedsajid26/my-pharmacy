import prisma from '../../../config/db.js';
import { sendOrderUpdateEmail } from '../../../config/mailer.js';
import {
  parseCoordsFromAddress,
  calculateRoadDistanceKm,
} from '../../../utils/distance.js';
import { getBdDayRange } from '../../../utils/timezone.js';
import {
  computeStockStatus,
  isBatchExpired,
  sortBatchesFefo,
  syncMedicineFromBatches,
} from '../../../utils/batchHelper.js';

export const getAllPrescriptionsAdminService = async (status) => {
  const where = {};
  if (status && status !== 'ALL') where.status = status;

  return await prisma.prescriptionOrder.findMany({
    where,
    include: {
      customer: {
        select: { name: true, phone: true, email: true, address: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
};

export const updatePrescriptionStatusService = async (id, status) => {
  return await prisma.prescriptionOrder.update({
    where: { id },
    data: { status },
  });
};

export const deletePrescriptionService = async (id) => {
  return await prisma.prescriptionOrder.delete({ where: { id } });
};

export const convertPrescriptionToOrderService = async (
  prescriptionId,
  { items = [], deliveryAddress, notes, paymentMethod = 'COD' }
) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Please add at least one medicine to create an order');
  }

  const prescription = await prisma.prescriptionOrder.findUnique({
    where: { id: prescriptionId },
    include: { customer: true },
  });

  if (!prescription) {
    throw new Error('Prescription order not found');
  }
  if (!prescription.customer) {
    throw new Error('Customer record not found for this prescription');
  }

  const finalAddress =
    (deliveryAddress && deliveryAddress.trim()) ||
    prescription.customer.address ||
    'Address to be confirmed by phone';

  const preSettings = await prisma.storefrontSetting.findUnique({
    where: { id: 'settings' },
  });
  const customerCoords = parseCoordsFromAddress(finalAddress);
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

  const txResult = await prisma.$transaction(async (tx) => {
    const settings = (await tx.storefrontSetting.findUnique({
      where: { id: 'settings' },
      include: { discountTiers: { orderBy: { threshold: 'asc' } } },
    })) || {
      minOrderForFreeDelivery: 500,
      deliveryCharge: 20,
      deliveryChargePerKm: 5,
      discountTiers: [],
    };

    let subtotal = 0;
    const orderItemsToCreate = [];

    for (const item of items) {
      const qty = parseInt(item.quantity, 10) || 1;
      if (qty <= 0) continue;

      const medicine = await tx.medicine.findUnique({
        where: { id: item.medicineId || item.id },
        include: { batches: true },
      });
      if (!medicine) {
        throw new Error(`Medicine ${item.name || 'item'} not found`);
      }

      const startOfToday = getBdDayRange().start;
      const hasBatches = (medicine.batches || []).length > 0;
      if (hasBatches) {
        const sellableBatches = sortBatchesFefo(
          medicine.batches.filter(
            (b) => (b.quantity || 0) > 0 && !isBatchExpired(b.expiryDate, startOfToday)
          )
        );
        const totalAvailable = sellableBatches.reduce((sum, b) => sum + (b.quantity || 0), 0);
        if (totalAvailable < qty) {
          throw new Error(`Insufficient sellable stock for ${medicine.name}. Only ${totalAvailable} left.`);
        }
        let remaining = qty;
        for (const batch of sellableBatches) {
          if (remaining <= 0) break;
          const take = Math.min(remaining, batch.quantity);
          await tx.medicineBatch.update({
            where: { id: batch.id },
            data: { quantity: batch.quantity - take },
          });
          remaining -= take;
        }
        await syncMedicineFromBatches(tx, medicine.id);
      } else {
        if (medicine.stock < qty) {
          throw new Error(`Insufficient stock for ${medicine.name}. Only ${medicine.stock} left.`);
        }
        const newStock = medicine.stock - qty;
        await tx.medicine.update({
          where: { id: medicine.id },
          data: {
            stock: newStock,
            status: computeStockStatus(newStock),
          },
        });
      }

      const discountPercent = Number(medicine.onlineDiscountPercent) || 0;
      const unitPrice =
        discountPercent > 0
          ? parseFloat((medicine.sellingPrice * (1 - discountPercent / 100)).toFixed(2))
          : medicine.sellingPrice;
      const itemTotal = parseFloat((unitPrice * qty).toFixed(2));
      subtotal += itemTotal;

      orderItemsToCreate.push({
        medicineId: medicine.id,
        quantity: qty,
        unitPrice,
        totalPrice: itemTotal,
      });
    }

    if (orderItemsToCreate.length === 0) {
      throw new Error('No valid medicine items selected');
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

    const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
    const orderNo = `ORD-${Date.now().toString().slice(-6)}-${randomStr}`;
    const totalAmount = Number(Math.max(0, subtotal + deliveryCharge - discount).toFixed(2));

    const order = await tx.onlineOrder.create({
      data: {
        orderNo,
        customerId: prescription.customer.id,
        customerName: prescription.customer.name,
        customerPhone: prescription.customer.phone,
        address: finalAddress,
        notes: notes || prescription.notes || `From Prescription (${prescription.durationDays})`,
        subtotal,
        deliveryCharge,
        discount,
        totalAmount,
        status: 'ACCEPTED',
        acceptedAt: new Date(),
        paymentMethod,
        paymentStatus: 'UNPAID',
        items: { create: orderItemsToCreate },
      },
      include: {
        items: { include: { medicine: true } },
      },
    });

    const updatedPrescription = await tx.prescriptionOrder.update({
      where: { id: prescriptionId },
      data: { status: 'APPROVED' },
    });

    return { order, prescription: updatedPrescription };
  });

  if (prescription.customer.email) {
    sendOrderUpdateEmail(prescription.customer.email, {
      customerName: prescription.customer.name,
      orderNo: txResult.order.orderNo,
      status: txResult.order.status,
      totalAmount: txResult.order.totalAmount,
    }).catch((err) => console.error('Order email error:', err));
  }

  return txResult;
};
