import prisma from '../../../config/db.js';
import { notifyBackInStockCustomers } from '../item_management/restock-notifier.js';

const computeStockStatus = (stock) => (stock <= 0 ? 'Out of Stock' : stock <= 10 ? 'Low' : 'In Stock');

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
    const processedItems = [];

    for (const item of items) {
      let medicineId = item.medicineId;
      const qty = parseInt(item.quantity, 10) || 0;
      const unitCost = parseFloat(item.unitPrice) || 0;
      const sellingPrice = parseFloat(item.sellingPrice) || 0;

      if (!medicineId && item.name) {
        const newMedicine = await tx.medicine.create({
          data: {
            name: item.name,
            genericName: item.genericName || '',
            company: item.company || company,
            category: item.category || 'Tablet',
            purchasePrice: unitCost,
            sellingPrice,
            status: computeStockStatus(0),
            stock: 0,
          },
        });
        medicineId = newMedicine.id;
      }

      processedItems.push({
        medicineId,
        quantity: qty,
        unitPrice: unitCost,
        totalPrice: Number((qty * unitCost).toFixed(2)),
      });

      if (medicineId) {
        const prevMed = await tx.medicine.findUnique({
          where: { id: medicineId },
          select: { stock: true, purchasePrice: true },
        });
        const prevStock = Number(prevMed?.stock || 0);
        const prevCost = Number(prevMed?.purchasePrice || 0);
        const newStock = prevStock + qty;
        const weightedAvgCost =
          prevStock > 0 && prevCost > 0 && newStock > 0
            ? Number((((prevStock * prevCost) + (qty * unitCost)) / newStock).toFixed(2))
            : Number(unitCost.toFixed(2));

        if (prevStock <= 0 && newStock > 0) {
          restockedIds.push(medicineId);
        }

        await tx.medicine.update({
          where: { id: medicineId },
          data: {
            stock: newStock,
            status: computeStockStatus(newStock),
            purchasePrice: weightedAvgCost,
            ...(sellingPrice > 0 ? { sellingPrice } : {}),
          },
        });
      }
    }

    return await tx.purchase.create({
      data: {
        invoiceNo,
        supplier: company,
        totalAmount: parseFloat(totalAmount),
        items: {
          create: processedItems,
        },
      },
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

    // Validate net stock change so stock can never drop below zero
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

    // Revert old purchase stock & status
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

    await tx.purchaseItem.deleteMany({ where: { purchaseId: id } });

    const processedItems = [];
    for (const item of items) {
      let medicineId = item.medicineId;
      const qty = parseInt(item.quantity, 10) || 0;
      const unitCost = parseFloat(item.unitPrice) || 0;
      const sellingPrice = parseFloat(item.sellingPrice) || 0;

      if (!medicineId && item.name) {
        const newMedicine = await tx.medicine.create({
          data: {
            name: item.name,
            genericName: item.genericName || '',
            company: item.company || company,
            category: item.category || 'Tablet',
            purchasePrice: unitCost,
            sellingPrice,
            status: computeStockStatus(0),
            stock: 0,
          },
        });
        medicineId = newMedicine.id;
      }

      processedItems.push({
        medicineId,
        quantity: qty,
        unitPrice: unitCost,
        totalPrice: Number((qty * unitCost).toFixed(2)),
      });

      if (medicineId) {
        const med = await tx.medicine.findUnique({
          where: { id: medicineId },
          select: { stock: true, purchasePrice: true },
        });
        const prevStock = Number(med?.stock || 0);
        const prevCost = Number(med?.purchasePrice || 0);
        const nextStock = prevStock + qty;
        const weightedAvgCost =
          prevStock > 0 && prevCost > 0 && nextStock > 0
            ? Number((((prevStock * prevCost) + (qty * unitCost)) / nextStock).toFixed(2))
            : Number(unitCost.toFixed(2));

        await tx.medicine.update({
          where: { id: medicineId },
          data: {
            stock: nextStock,
            status: computeStockStatus(nextStock),
            purchasePrice: weightedAvgCost,
            ...(sellingPrice > 0 ? { sellingPrice } : {}),
          },
        });
      }
    }

    return await tx.purchase.update({
      where: { id },
      data: {
        supplier: company,
        totalAmount: parseFloat(totalAmount),
        items: { create: processedItems },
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

    await tx.purchaseItem.deleteMany({ where: { purchaseId: id } });
    await tx.purchase.delete({ where: { id } });
  });
};
