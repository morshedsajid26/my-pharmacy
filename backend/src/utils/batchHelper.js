import { getBdDayRange } from './timezone.js';

export const computeStockStatus = (stock) => {
  const n = Number(stock) || 0;
  return n <= 0 ? 'Out of Stock' : n <= 10 ? 'Low' : 'In Stock';
};

export const isBatchExpired = (expiryDate, startOfToday = getBdDayRange().start) => {
  if (!expiryDate) return false;
  return new Date(expiryDate).getTime() < new Date(startOfToday).getTime();
};

/**
 * First-Expired-First-Out sort:
 * 1. Non-null expiryDate ascending
 * 2. Null expiryDate after dated batches
 * 3. Older createdAt first
 */
export const sortBatchesFefo = (batches = []) => {
  return [...batches].sort((a, b) => {
    const aExp = a.expiryDate ? new Date(a.expiryDate).getTime() : null;
    const bExp = b.expiryDate ? new Date(b.expiryDate).getTime() : null;

    if (aExp !== null && bExp !== null && aExp !== bExp) {
      return aExp - bExp;
    }
    if (aExp !== null && bExp === null) return -1;
    if (aExp === null && bExp !== null) return 1;

    const aCreated = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bCreated = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return aCreated - bCreated;
  });
};

/**
 * Ensures a legacy medicine (stock > 0 with zero MedicineBatch rows)
 * gets its existing stock preserved as an OPENING batch before adding a new batch.
 */
export const ensureInitialBatchForLegacyMedicine = async (tx, medicineId) => {
  const existingCount = await tx.medicineBatch.count({ where: { medicineId } });
  if (existingCount > 0) return null;

  const med = await tx.medicine.findUnique({ where: { id: medicineId } });
  if (!med || (med.stock || 0) <= 0) return null;

  return await tx.medicineBatch.create({
    data: {
      medicineId,
      batchNo: 'OPENING',
      expiryDate: med.expiryDate || null,
      purchasePrice: Number(med.purchasePrice || 0),
      sellingPrice: Number(med.sellingPrice || 0),
      quantity: med.stock,
      supplier: med.company || null,
      purchaseId: null,
    },
  });
};

/**
 * Recomputes Medicine's aggregate sellable stock, status, primary MRP,
 * weighted-average purchasePrice, and nearest non-expired expiryDate from its batches.
 */
export const syncMedicineFromBatches = async (tx, medicineId) => {
  const allBatches = await tx.medicineBatch.findMany({
    where: { medicineId },
    orderBy: { createdAt: 'asc' },
  });

  if (allBatches.length === 0) {
    return null;
  }

  const startOfToday = getBdDayRange().start;
  const sellableBatches = sortBatchesFefo(
    allBatches.filter((b) => (b.quantity || 0) > 0 && !isBatchExpired(b.expiryDate, startOfToday))
  );

  const totalSellableStock = sellableBatches.reduce((sum, b) => sum + (b.quantity || 0), 0);
  const totalCost = sellableBatches.reduce(
    (sum, b) => sum + (b.quantity || 0) * Number(b.purchasePrice || 0),
    0
  );

  const updateData = {
    stock: totalSellableStock,
    status: computeStockStatus(totalSellableStock),
  };

  if (sellableBatches.length > 0) {
    const primaryBatch = sellableBatches[0];
    updateData.sellingPrice = Number(primaryBatch.sellingPrice || 0);
    updateData.purchasePrice = Number((totalCost / totalSellableStock).toFixed(2));
    const datedBatches = sellableBatches.filter((b) => b.expiryDate);
    updateData.expiryDate = datedBatches.length > 0 ? datedBatches[0].expiryDate : null;
  }

  return await tx.medicine.update({
    where: { id: medicineId },
    data: updateData,
  });
};
