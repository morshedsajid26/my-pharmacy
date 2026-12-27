import prisma from '../../../config/db.js';
import { notifyBackInStockCustomers } from '../item_management/restock-notifier.js';
import {
  computeStockStatus,
  ensureInitialBatchForLegacyMedicine,
  syncMedicineFromBatches,
} from '../../../utils/batchHelper.js';

const parseExpiryDate = (val) => {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const getPurchasesService = async () => {
  return await prisma.purchase.findMany({
    include: {
      items: { include: { medicine: true } },
    },
    orderBy: { date: 'desc' },
  });
};

export const recordPurchaseService = async ({ company, items, totalAmount }) => {
  const restockedIds = [];

  const purchase = await prisma.$transaction(async (tx) => {
    const invoiceNo = `PUR-${Date.now()}`;
    const createdPurchase = await tx.purchase.create({
      data: {
        invoiceNo,
        supplier: company,
        totalAmount: parseFloat(totalAmount),
      },
    });

    const affectedMedIds = new Set();

    for (const item of items) {
      let medicineId = item.medicineId;
      const qty = parseInt(item.quantity, 10) || 0;
      const unitCost = parseFloat(item.unitPrice) || 0;
      const sellingPrice = parseFloat(item.sellingPrice) || 0;
      const expiryDate = parseExpiryDate(item.expiryDate);
      const batchNo = item.batchNo ? String(item.batchNo).trim() : null;

      if (!medicineId && item.name) {
        const newMedicine = await tx.medicine.create({
          data: {
            name: item.name,
            genericName: item.genericName || '',
            company: item.company || company,
            category: item.category || 'Tablet',
            purchasePrice: unitCost,
            sellingPrice,
            expiryDate,
            status: computeStockStatus(0),
            stock: 0,
          },
        });
        medicineId = newMedicine.id;
      }

      if (!medicineId) continue;

      const prevMed = await tx.medicine.findUnique({
        where: { id: medicineId },
        select: { stock: true, sellingPrice: true },
      });
      const prevStock = Number(prevMed?.stock || 0);
      const effectiveSellingPrice = sellingPrice > 0 ? sellingPrice : Number(prevMed?.sellingPrice || 0);

      // Preserve any legacy stock before creating the new batch
      await ensureInitialBatchForLegacyMedicine(tx, medicineId);

      await tx.purchaseItem.create({
        data: {
          purchaseId: createdPurchase.id,
          medicineId,
          quantity: qty,
          unitPrice: unitCost,
          sellingPrice: effectiveSellingPrice,
          expiryDate,
          batchNo,
          totalPrice: Number((qty * unitCost).toFixed(2)),
        },
      });

      if (qty > 0) {
        await tx.medicineBatch.create({
          data: {
            medicineId,
            batchNo: batchNo || invoiceNo,
            expiryDate,
            purchasePrice: unitCost,
            sellingPrice: effectiveSellingPrice,
            quantity: qty,
            supplier: company,
            purchaseId: createdPurchase.id,
          },
        });
      }

      affectedMedIds.add(medicineId);
      if (prevStock <= 0 && qty > 0) {
        restockedIds.push(medicineId);
      }
    }

    for (const medId of affectedMedIds) {
      await syncMedicineFromBatches(tx, medId);
    }

    return await tx.purchase.findUnique({
      where: { id: createdPurchase.id },
      include: {
        items: { include: { medicine: true } },
      },
    });
  });

  if (restockedIds.length > 0) {
    notifyBackInStockCustomers(restockedIds).catch((err) =>
      console.error('Restock notify error:', err)
    );
  }

  return purchase;
};

export const updatePurchaseService = async (id, { company, items, totalAmount }) => {
  return await prisma.$transaction(async (tx) => {
    const oldPurchase = await tx.purchase.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!oldPurchase) throw new Error('Purchase record not found');

    const oldBatches = await tx.medicineBatch.findMany({ where: { purchaseId: id } });
    const affectedMedIds = new Set();

    if (oldBatches.length > 0) {
      const oldItemQtyByMed = new Map();
      for (const oldItem of oldPurchase.items) {
        if (!oldItem.medicineId) continue;
        affectedMedIds.add(oldItem.medicineId);
        oldItemQtyByMed.set(
          oldItem.medicineId,
          (oldItemQtyByMed.get(oldItem.medicineId) || 0) + (oldItem.quantity || 0)
        );
      }

      const oldBatchQtyByMed = new Map();
      for (const b of oldBatches) {
        oldBatchQtyByMed.set(
          b.medicineId,
          (oldBatchQtyByMed.get(b.medicineId) || 0) + (b.quantity || 0)
        );
      }

      for (const [medId, origQty] of oldItemQtyByMed.entries()) {
        const remainingQty = oldBatchQtyByMed.get(medId) || 0;
        if (remainingQty < origQty) {
          const med = await tx.medicine.findUnique({
            where: { id: medId },
            select: { name: true },
          });
          throw new Error(
            `Cannot update purchase: units of ${med?.name || 'medicine'} from this batch have already been sold`
          );
        }
      }

      await tx.medicineBatch.deleteMany({ where: { purchaseId: id } });
    } else {
      // Legacy purchase fallback (no MedicineBatch records linked)
      const oldQtyByMed = new Map();
      for (const oldItem of oldPurchase.items) {
        if (!oldItem.medicineId) continue;
        oldQtyByMed.set(oldItem.medicineId, (oldQtyByMed.get(oldItem.medicineId) || 0) + (oldItem.quantity || 0));
      }

      const newQtyByMed = new Map();
      for (const item of items) {
        if (!item.medicineId) continue;
        const qty = parseInt(item.quantity, 10) || 0;
        newQtyByMed.set(item.medicineId, (newQtyByMed.get(item.medicineId) || 0) + qty);
      }

      const allMedIds = new Set([...oldQtyByMed.keys(), ...newQtyByMed.keys()]);
      for (const medId of allMedIds) {
        const med = await tx.medicine.findUnique({
          where: { id: medId },
          select: { id: true, name: true, stock: true },
        });
        if (!med) continue;
        const delta = (newQtyByMed.get(medId) || 0) - (oldQtyByMed.get(medId) || 0);
        if ((med.stock || 0) + delta < 0) {
          throw new Error(
            `Cannot update purchase: units of ${med.name} from this purchase have already been sold (available stock: ${med.stock})`
          );
        }
      }

      for (const [medId, oldQty] of oldQtyByMed.entries()) {
        const med = await tx.medicine.findUnique({
          where: { id: medId },
          select: { stock: true },
        });
        if (!med) continue;
        const revertedStock = Math.max(0, (med.stock || 0) - oldQty);
        await tx.medicine.update({
          where: { id: medId },
          data: {
            stock: revertedStock,
            status: computeStockStatus(revertedStock),
          },
        });
      }
    }

    await tx.purchaseItem.deleteMany({ where: { purchaseId: id } });

    for (const item of items) {
      let medicineId = item.medicineId;
      const qty = parseInt(item.quantity, 10) || 0;
      const unitCost = parseFloat(item.unitPrice) || 0;
      const sellingPrice = parseFloat(item.sellingPrice) || 0;
      const expiryDate = parseExpiryDate(item.expiryDate);
      const batchNo = item.batchNo ? String(item.batchNo).trim() : null;

      if (!medicineId && item.name) {
        const newMedicine = await tx.medicine.create({
          data: {
            name: item.name,
            genericName: item.genericName || '',
            company: item.company || company,
            category: item.category || 'Tablet',
            purchasePrice: unitCost,
            sellingPrice,
            expiryDate,
            status: computeStockStatus(0),
            stock: 0,
          },
        });
        medicineId = newMedicine.id;
      }

      if (!medicineId) continue;

      const med = await tx.medicine.findUnique({
        where: { id: medicineId },
        select: { sellingPrice: true },
      });
      const effectiveSellingPrice = sellingPrice > 0 ? sellingPrice : Number(med?.sellingPrice || 0);

      await ensureInitialBatchForLegacyMedicine(tx, medicineId);

      await tx.purchaseItem.create({
        data: {
          purchaseId: id,
          medicineId,
          quantity: qty,
          unitPrice: unitCost,
          sellingPrice: effectiveSellingPrice,
          expiryDate,
          batchNo,
          totalPrice: Number((qty * unitCost).toFixed(2)),
        },
      });

      if (qty > 0) {
        await tx.medicineBatch.create({
          data: {
            medicineId,
            batchNo: batchNo || oldPurchase.invoiceNo,
            expiryDate,
            purchasePrice: unitCost,
            sellingPrice: effectiveSellingPrice,
            quantity: qty,
            supplier: company,
            purchaseId: id,
          },
        });
      }

      affectedMedIds.add(medicineId);
    }

    for (const medId of affectedMedIds) {
      const synced = await syncMedicineFromBatches(tx, medId);
      if (!synced) {
        await tx.medicine.update({
          where: { id: medId },
          data: { stock: 0, status: computeStockStatus(0) },
        });
      }
    }

    return await tx.purchase.update({
      where: { id },
      data: {
        supplier: company,
        totalAmount: parseFloat(totalAmount),
      },
      include: { items: { include: { medicine: true } } },
    });
  });
};

export const deletePurchaseService = async (id) => {
  return await prisma.$transaction(async (tx) => {
    const oldPurchase = await tx.purchase.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!oldPurchase) throw new Error('Purchase record not found');

    const oldBatches = await tx.medicineBatch.findMany({ where: { purchaseId: id } });
    const affectedMedIds = new Set();

    if (oldBatches.length > 0) {
      const origQtyByMed = new Map();
      for (const item of oldPurchase.items) {
        if (!item.medicineId) continue;
        affectedMedIds.add(item.medicineId);
        origQtyByMed.set(
          item.medicineId,
          (origQtyByMed.get(item.medicineId) || 0) + (item.quantity || 0)
        );
      }

      const batchQtyByMed = new Map();
      for (const b of oldBatches) {
        batchQtyByMed.set(
          b.medicineId,
          (batchQtyByMed.get(b.medicineId) || 0) + (b.quantity || 0)
        );
      }

      for (const [medId, origQty] of origQtyByMed.entries()) {
        if ((batchQtyByMed.get(medId) || 0) < origQty) {
          const med = await tx.medicine.findUnique({
            where: { id: medId },
            select: { name: true },
          });
          throw new Error(`Cannot delete purchase: units of ${med?.name || 'medicine'} have already been sold`);
        }
      }

      await tx.medicineBatch.deleteMany({ where: { purchaseId: id } });
    } else {
      const qtyByMed = new Map();
      for (const item of oldPurchase.items) {
        if (!item.medicineId) continue;
        qtyByMed.set(item.medicineId, (qtyByMed.get(item.medicineId) || 0) + (item.quantity || 0));
      }

      for (const [medId, qty] of qtyByMed.entries()) {
        const med = await tx.medicine.findUnique({
          where: { id: medId },
          select: { name: true, stock: true },
        });
        if (!med) continue;
        if ((med.stock || 0) < qty) {
          throw new Error(`Cannot delete purchase: units of ${med.name} have already been sold`);
        }
      }

      for (const [medId, qty] of qtyByMed.entries()) {
        const med = await tx.medicine.findUnique({
          where: { id: medId },
          select: { stock: true },
        });
        if (!med) continue;
        const nextStock = Math.max(0, (med.stock || 0) - qty);
        await tx.medicine.update({
          where: { id: medId },
          data: {
            stock: nextStock,
            status: computeStockStatus(nextStock),
          },
        });
      }
    }

    await tx.purchaseItem.deleteMany({ where: { purchaseId: id } });
    await tx.purchase.delete({ where: { id } });

    for (const medId of affectedMedIds) {
      const synced = await syncMedicineFromBatches(tx, medId);
      if (!synced) {
        await tx.medicine.update({
          where: { id: medId },
          data: { stock: 0, status: computeStockStatus(0) },
        });
      }
    }
  });
};
