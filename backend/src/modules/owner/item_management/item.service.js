import prisma from '../../../config/db.js';
import { notifyBackInStockCustomers } from './restock-notifier.js';
import { getBdDayRange } from '../../../utils/timezone.js';
import {
  computeStockStatus,
  isBatchExpired,
  sortBatchesFefo,
  syncMedicineFromBatches,
} from '../../../utils/batchHelper.js';

export const getOwnerMedicinesService = async ({ search, category, company }) => {
  const where = {};
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { genericName: { contains: search, mode: 'insensitive' } },
      { company: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (category) where.category = category;
  if (company) where.company = company;

  const startOfToday = getBdDayRange().start;
  const medicines = await prisma.medicine.findMany({
    where,
    include: {
      batches: {
        where: { quantity: { gt: 0 } },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return medicines.map((med) => {
    const activeBatches = sortBatchesFefo(
      (med.batches || []).filter((b) => !isBatchExpired(b.expiryDate, startOfToday))
    );
    return {
      ...med,
      batches: activeBatches,
    };
  });
};

export const getLowStockMedicinesService = async () => {
  return await prisma.medicine.findMany({
    where: { stock: { lte: 10 } },
    orderBy: { stock: 'asc' },
  });
};

export const getMedicineByIdService = async (id) => {
  const medicine = await prisma.medicine.findUnique({
    where: { id },
    include: { batches: { where: { quantity: { gt: 0 } } } },
  });
  if (!medicine) throw new Error('Medicine not found');
  return {
    ...medicine,
    batches: sortBatchesFefo(medicine.batches || []),
  };
};

export const addMedicineService = async (data) => {
  const stock = parseInt(data.stock, 10) || 0;
  const purchasePrice = parseFloat(data.purchasePrice) || 0;
  const sellingPrice = parseFloat(data.sellingPrice) || 0;
  const expiryDate = data.expiryDate ? new Date(data.expiryDate) : null;
  const status = computeStockStatus(stock);

  return await prisma.$transaction(async (tx) => {
    const medicine = await tx.medicine.create({
      data: {
        name: data.name,
        genericName: data.genericName || null,
        company: data.company,
        category: data.category || 'Tablet',
        purchasePrice,
        sellingPrice,
        onlineDiscountPercent: Math.max(0, Math.min(100, parseFloat(data.onlineDiscountPercent) || 0)),
        stock,
        expiryDate,
        image: data.image || null,
        status,
      },
    });

    if (stock > 0) {
      await tx.medicineBatch.create({
        data: {
          medicineId: medicine.id,
          batchNo: 'OPENING',
          expiryDate,
          purchasePrice,
          sellingPrice,
          quantity: stock,
          supplier: data.company || null,
        },
      });
    }

    return medicine;
  });
};

export const updateMedicineService = async (id, data) => {
  const existing = await prisma.medicine.findUnique({
    where: { id },
    include: { batches: { where: { quantity: { gt: 0 } } } },
  });
  if (!existing) throw new Error('Medicine not found');

  const stock = data.stock !== undefined ? parseInt(data.stock, 10) : existing.stock;
  const purchasePrice =
    data.purchasePrice !== undefined ? (parseFloat(data.purchasePrice) || 0) : existing.purchasePrice;
  const sellingPrice =
    data.sellingPrice !== undefined ? (parseFloat(data.sellingPrice) || 0) : existing.sellingPrice;
  const expiryDate =
    data.expiryDate !== undefined
      ? (data.expiryDate ? new Date(data.expiryDate) : null)
      : existing.expiryDate;
  const status = computeStockStatus(stock);

  const updated = await prisma.$transaction(async (tx) => {
    const hasMultiBatch = (existing.batches || []).length > 1;
    const med = await tx.medicine.update({
      where: { id },
      data: {
        name: data.name !== undefined ? data.name : existing.name,
        genericName: data.genericName !== undefined ? (data.genericName || null) : existing.genericName,
        company: data.company !== undefined ? data.company : existing.company,
        category: data.category !== undefined ? (data.category || 'Tablet') : existing.category,
        onlineDiscountPercent:
          data.onlineDiscountPercent !== undefined
            ? Math.max(0, Math.min(100, parseFloat(data.onlineDiscountPercent) || 0))
            : (existing.onlineDiscountPercent || 0),
        image: data.image !== undefined ? (data.image || null) : existing.image,
        ...(!hasMultiBatch
          ? {
              purchasePrice,
              sellingPrice,
              stock,
              status,
              expiryDate,
            }
          : {}),
      },
    });

    if (!hasMultiBatch && (existing.batches || []).length === 1) {
      await tx.medicineBatch.update({
        where: { id: existing.batches[0].id },
        data: {
          quantity: stock,
          purchasePrice,
          sellingPrice,
          expiryDate,
        },
      });
    }

    return med;
  });

  if (existing.stock <= 0 && stock > 0) {
    notifyBackInStockCustomers([id]).catch((err) =>
      console.error('Restock notify error:', err)
    );
  }

  return updated;
};

export const deleteMedicineService = async (id) => {
  const [hasSales, hasPurchases, hasOnlineOrders] = await Promise.all([
    prisma.saleItem.count({ where: { medicineId: id } }),
    prisma.purchaseItem.count({ where: { medicineId: id } }),
    prisma.onlineOrderItem.count({ where: { medicineId: id } }),
  ]);

  if (hasSales > 0 || hasPurchases > 0 || hasOnlineOrders > 0) {
    throw new Error(
      `Cannot delete: Medicine is referenced in ${hasSales} sales, ${hasPurchases} purchases, and ${hasOnlineOrders} online orders. Set stock to 0 instead.`
    );
  }

  return await prisma.medicine.delete({ where: { id } });
};

export const getExpiryReportService = async () => {
  const startOfToday = getBdDayRange().start;
  const MS_PER_DAY = 24 * 60 * 60 * 1000;

  const [batches, legacyMedicines] = await Promise.all([
    prisma.medicineBatch.findMany({
      where: {
        quantity: { gt: 0 },
        expiryDate: { not: null },
      },
      include: {
        medicine: {
          select: { id: true, name: true, company: true, category: true },
        },
      },
      orderBy: { expiryDate: 'asc' },
    }),
    prisma.medicine.findMany({
      where: {
        stock: { gt: 0 },
        expiryDate: { not: null },
        batches: { none: {} },
      },
      orderBy: { expiryDate: 'asc' },
    }),
  ]);

  const rows = [
    ...batches.map((b) => ({
      batchId: b.id,
      isLegacy: false,
      medicineId: b.medicineId,
      name: b.medicine?.name || 'Unknown Medicine',
      company: b.supplier || b.medicine?.company || '',
      category: b.medicine?.category || 'Tablet',
      batchNo: b.batchNo || null,
      expiryDate: b.expiryDate,
      quantity: b.quantity,
      purchasePrice: Number(b.purchasePrice || 0),
      sellingPrice: Number(b.sellingPrice || 0),
      costValue: Number(((b.quantity || 0) * Number(b.purchasePrice || 0)).toFixed(2)),
    })),
    ...legacyMedicines.map((m) => ({
      batchId: `legacy-${m.id}`,
      isLegacy: true,
      medicineId: m.id,
      name: m.name,
      company: m.company || '',
      category: m.category || 'Tablet',
      batchNo: 'LEGACY',
      expiryDate: m.expiryDate,
      quantity: m.stock,
      purchasePrice: Number(m.purchasePrice || 0),
      sellingPrice: Number(m.sellingPrice || 0),
      costValue: Number(((m.stock || 0) * Number(m.purchasePrice || 0)).toFixed(2)),
    })),
  ];

  const expired = [];
  const critical30 = [];
  const warning90 = [];

  for (const row of rows) {
    const daysLeft = Math.floor((new Date(row.expiryDate).getTime() - startOfToday.getTime()) / MS_PER_DAY);
    const enriched = { ...row, daysLeft };
    if (daysLeft < 0) {
      expired.push(enriched);
    } else if (daysLeft <= 30) {
      critical30.push(enriched);
    } else if (daysLeft <= 90) {
      warning90.push(enriched);
    }
  }

  const sortByDays = (a, b) => a.daysLeft - b.daysLeft;
  expired.sort(sortByDays);
  critical30.sort(sortByDays);
  warning90.sort(sortByDays);

  return {
    expired,
    critical30,
    warning90,
    summary: {
      expiredCount: expired.length,
      expiredUnits: expired.reduce((s, r) => s + r.quantity, 0),
      expiredLossValue: Number(expired.reduce((s, r) => s + r.costValue, 0).toFixed(2)),
      critical30Count: critical30.length,
      critical30Units: critical30.reduce((s, r) => s + r.quantity, 0),
      warning90Count: warning90.length,
      warning90Units: warning90.reduce((s, r) => s + r.quantity, 0),
    },
  };
};

export const clearExpiredBatchService = async (
  batchId,
  { action = 'WRITE_OFF', quantity, note } = {},
  actedBy = 'Owner'
) => {
  const normalizedAction = String(action || 'WRITE_OFF').toUpperCase();
  if (!['WRITE_OFF', 'RETURNED'].includes(normalizedAction)) {
    throw new Error('Action must be WRITE_OFF or RETURNED');
  }

  return await prisma.$transaction(async (tx) => {
    const isLegacy = String(batchId).startsWith('legacy-');
    let medName = 'Medicine';
    let clearQty = 0;
    let lossValue = 0;

    if (isLegacy) {
      const medId = String(batchId).replace(/^legacy-/, '');
      const med = await tx.medicine.findUnique({ where: { id: medId } });
      if (!med) throw new Error('Medicine not found');
      const requested = quantity !== undefined && quantity !== null ? parseInt(quantity, 10) : med.stock;
      if (!Number.isInteger(requested) || requested <= 0 || requested > med.stock) {
        throw new Error(`Invalid quantity. Available stock: ${med.stock}`);
      }
      clearQty = requested;
      medName = med.name;
      lossValue = Number((clearQty * Number(med.purchasePrice || 0)).toFixed(2));

      const nextStock = med.stock - clearQty;
      await tx.medicine.update({
        where: { id: med.id },
        data: {
          stock: nextStock,
          status: computeStockStatus(nextStock),
          ...(nextStock === 0 ? { expiryDate: null } : {}),
        },
      });
    } else {
      const batch = await tx.medicineBatch.findUnique({
        where: { id: batchId },
        include: { medicine: { select: { name: true } } },
      });
      if (!batch) throw new Error('Medicine batch not found');

      const requested = quantity !== undefined && quantity !== null ? parseInt(quantity, 10) : batch.quantity;
      if (!Number.isInteger(requested) || requested <= 0 || requested > batch.quantity) {
        throw new Error(`Invalid quantity. Available batch quantity: ${batch.quantity}`);
      }

      clearQty = requested;
      medName = batch.medicine?.name || 'Medicine';
      lossValue = Number((clearQty * Number(batch.purchasePrice || 0)).toFixed(2));

      await tx.medicineBatch.update({
        where: { id: batch.id },
        data: { quantity: batch.quantity - clearQty },
      });

      await syncMedicineFromBatches(tx, batch.medicineId);
    }

    if (normalizedAction === 'WRITE_OFF' && lossValue > 0 && tx.expense) {
      await tx.expense.create({
        data: {
          title: `Expired Write-off: ${medName} (${clearQty} pcs)`,
          category: 'Expired Medicine Loss',
          amount: lossValue,
          paymentMethod: 'WRITE_OFF',
          note: note || `Batch cleared by ${actedBy}`,
          createdBy: actedBy || 'Owner',
          date: new Date(),
        },
      });
    }

    return {
      batchId,
      action: normalizedAction,
      clearedQuantity: clearQty,
      lossValue: normalizedAction === 'WRITE_OFF' ? lossValue : 0,
      medicineName: medName,
    };
  });
};
