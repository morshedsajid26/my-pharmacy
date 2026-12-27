import prisma from '../../../config/db.js';

export const getSalesHistoryService = async (currentUser = null) => {
  const isStaff = String(currentUser?.role || '').toLowerCase() === 'staff';
  const where = isStaff
    ? { staffId: currentUser.id, isOnline: false }
    : {};

  return await prisma.sale.findMany({
    where,
    include: {
      customer: true,
      staff: { select: { id: true, name: true, email: true, role: true } },
      items: { include: { medicine: true } },
    },
    orderBy: { date: 'desc' },
  });
};

const MAX_STAFF_DISCOUNT_PERCENT = 20;

export const recordSaleService = async (
  { items, totalAmount, customerId, paidAmount = 0, dueAmount = 0, walkingCustomerName },
  currentUser = null
) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Cannot record a sale without items');
  }

  const staffId = typeof currentUser === 'string' ? currentUser : currentUser?.id || null;
  const isStaff =
    typeof currentUser === 'object' &&
    String(currentUser?.role || '').toLowerCase() === 'staff';

  return await prisma.$transaction(async (tx) => {
    const invoiceNo = `INV-${Date.now()}`;
    let totalProfit = 0;
    let subtotal = 0;
    const saleItems = [];

    for (const item of items) {
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty <= 0) {
        throw new Error('Item quantity must be a positive whole number');
      }

      const medicine = await tx.medicine.findUnique({
        where: { id: item.medicineId },
      });

      if (!medicine || medicine.stock < qty) {
        throw new Error(`Insufficient stock for ${medicine?.name || 'medicine'}`);
      }

      const profit = (medicine.sellingPrice - medicine.purchasePrice) * qty;
      totalProfit += profit;
      subtotal += medicine.sellingPrice * qty;

      const newStock = medicine.stock - qty;
      await tx.medicine.update({
        where: { id: item.medicineId },
        data: {
          stock: newStock,
          status: newStock === 0 ? 'Out of Stock' : newStock <= 10 ? 'Low' : 'In Stock',
        },
      });

      saleItems.push({
        medicineId: item.medicineId,
        quantity: qty,
        unitPrice: medicine.sellingPrice,
        totalPrice: medicine.sellingPrice * qty,
      });
    }

    const parsedTotal = parseFloat(totalAmount);
    if (!Number.isFinite(parsedTotal) || parsedTotal < 0) {
      throw new Error('Total amount must be a valid non-negative number');
    }
    if (parsedTotal > subtotal + 0.01) {
      throw new Error(`Total amount (৳${parsedTotal.toFixed(2)}) cannot exceed subtotal (৳${subtotal.toFixed(2)})`);
    }

    const discountAndRoundOff = Math.max(0, subtotal - parsedTotal);
    if (isStaff && subtotal > 0) {
      const discountPercent = (discountAndRoundOff / subtotal) * 100;
      if (discountPercent > MAX_STAFF_DISCOUNT_PERCENT + 0.01) {
        throw new Error(`Staff discount cannot exceed ${MAX_STAFF_DISCOUNT_PERCENT}%`);
      }
    }

    const rawPaid = paidAmount === undefined || paidAmount === null || paidAmount === '' ? parsedTotal : parseFloat(paidAmount);
    if (!Number.isFinite(rawPaid) || rawPaid < 0) {
      throw new Error('Paid amount must be a valid non-negative number');
    }
    const normalizedTotal = Number(parsedTotal.toFixed(2));
    const normalizedPaid = Number(Math.min(normalizedTotal, rawPaid).toFixed(2));
    const normalizedDue = Number(Math.max(0, normalizedTotal - normalizedPaid).toFixed(2));

    if (normalizedDue > 0 && !customerId) {
      throw new Error('Please select a registered customer to record due balance');
    }

    const finalProfit = Number((totalProfit - discountAndRoundOff).toFixed(2));

    if (customerId) {
      await tx.customer.update({
        where: { id: customerId },
        data: {
          totalSpent: { increment: normalizedTotal },
          dueAmount: { increment: normalizedDue },
        },
      });
    }

    return await tx.sale.create({
      data: {
        invoiceNo,
        totalAmount: normalizedTotal,
        paidAmount: normalizedPaid,
        dueAmount: normalizedDue,
        profit: finalProfit,
        itemsCount: items.length,
        customerId: customerId || null,
        walkingCustomerName: walkingCustomerName || null,
        staffId,
        items: {
          create: saleItems,
        },
      },
      include: {
        items: { include: { medicine: true } },
        customer: true,
        staff: { select: { id: true, name: true, role: true } },
      },
    });
  });
};

export const returnSaleService = async (saleId, payload = {}) => {
  const { items: requestedItems, refundAmount } = payload || {};

  return await prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({
      where: { id: saleId },
      include: {
        items: { include: { medicine: true } },
        customer: true,
      },
    });

    if (!sale) {
      throw new Error('Sale record not found');
    }

    const qtyBySaleItemId = new Map();

    if (requestedItems !== undefined && requestedItems !== null) {
      if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
        throw new Error('Please select at least one item to return');
      }

      for (const reqItem of requestedItems) {
        const qty = Number(reqItem?.quantity || 0);
        if (!Number.isInteger(qty) || qty < 0) {
          throw new Error('Return quantity must be a whole number');
        }
        if (qty === 0) continue;

        const saleItem = sale.items.find(
          (item) =>
            (reqItem.saleItemId && item.id === reqItem.saleItemId) ||
            (!reqItem.saleItemId && reqItem.medicineId && item.medicineId === reqItem.medicineId)
        );

        if (!saleItem) {
          throw new Error('Selected item does not belong to this sale');
        }

        const accumulatedQty = (qtyBySaleItemId.get(saleItem.id) || 0) + qty;
        if (accumulatedQty > saleItem.quantity) {
          throw new Error(`Return quantity exceeds sold quantity for ${saleItem.medicine?.name || 'item'}`);
        }
        qtyBySaleItemId.set(saleItem.id, accumulatedQty);
      }

      if (qtyBySaleItemId.size === 0) {
        throw new Error('Please select at least one item to return');
      }
    } else {
      for (const item of sale.items) {
        qtyBySaleItemId.set(item.id, item.quantity);
      }
    }

    let totalOriginalQty = 0;
    let totalReturnedQty = 0;
    let returnedSubtotal = 0;
    let returnedCost = 0;

    for (const saleItem of sale.items) {
      totalOriginalQty += saleItem.quantity;
      const returnQty = qtyBySaleItemId.get(saleItem.id) || 0;
      if (returnQty <= 0) continue;

      totalReturnedQty += returnQty;
      returnedSubtotal += returnQty * (saleItem.unitPrice || 0);
      returnedCost += returnQty * (saleItem.medicine?.purchasePrice || 0);

      const med = await tx.medicine.findUnique({
        where: { id: saleItem.medicineId },
        select: { stock: true },
      });
      if (med) {
        const newStock = (med.stock || 0) + returnQty;
        await tx.medicine.update({
          where: { id: saleItem.medicineId },
          data: {
            stock: newStock,
            status: newStock === 0 ? 'Out of Stock' : newStock <= 10 ? 'Low' : 'In Stock',
          },
        });
      }

      if (returnQty >= saleItem.quantity) {
        await tx.saleItem.delete({ where: { id: saleItem.id } });
      } else {
        const remainingQty = saleItem.quantity - returnQty;
        await tx.saleItem.update({
          where: { id: saleItem.id },
          data: {
            quantity: remainingQty,
            totalPrice: Number((remainingQty * (saleItem.unitPrice || 0)).toFixed(2)),
          },
        });
      }
    }

    const maxRefund = Number((sale.totalAmount || 0).toFixed(2));
    let finalRefundAmount;
    if (refundAmount !== undefined && refundAmount !== null && refundAmount !== '') {
      const parsedRefund = Number(refundAmount);
      if (!Number.isFinite(parsedRefund) || parsedRefund < 0 || parsedRefund > maxRefund) {
        throw new Error(`Refund amount must be between 0 and ${maxRefund}`);
      }
      finalRefundAmount = Number(parsedRefund.toFixed(2));
    } else {
      finalRefundAmount = Math.min(maxRefund, Number(returnedSubtotal.toFixed(2)));
    }

    const currentDue = sale.dueAmount || 0;
    const dueReduction = Number(Math.min(currentDue, finalRefundAmount).toFixed(2));
    const cashRefund = Number(Math.max(0, finalRefundAmount - dueReduction).toFixed(2));

    if (sale.customerId && sale.customer) {
      const nextTotalSpent = Math.max(0, Number(((sale.customer.totalSpent || 0) - finalRefundAmount).toFixed(2)));
      const nextCustomerDue = Math.max(0, Number(((sale.customer.dueAmount || 0) - dueReduction).toFixed(2)));
      await tx.customer.update({
        where: { id: sale.customerId },
        data: {
          totalSpent: nextTotalSpent,
          dueAmount: nextCustomerDue,
        },
      });
    }

    const isFullReturn = totalReturnedQty >= totalOriginalQty;

    if (isFullReturn) {
      await tx.saleItem.deleteMany({ where: { saleId: sale.id } });
      await tx.sale.delete({ where: { id: sale.id } });

      return {
        id: sale.id,
        invoiceNo: sale.invoiceNo,
        isFullReturn: true,
        refundedAmount: finalRefundAmount,
        cashRefund,
        dueReduction,
        sale: null,
      };
    }

    const nextTotalAmount = Number(Math.max(0, (sale.totalAmount || 0) - finalRefundAmount).toFixed(2));
    const nextDueAmount = Number(Math.max(0, currentDue - dueReduction).toFixed(2));
    const nextPaidAmount = Number(Math.max(0, (sale.paidAmount || 0) - cashRefund).toFixed(2));
    const nextProfit = Number(((sale.profit || 0) - (finalRefundAmount - returnedCost)).toFixed(2));

    const updatedSale = await tx.sale.update({
      where: { id: sale.id },
      data: {
        totalAmount: nextTotalAmount,
        paidAmount: nextPaidAmount,
        dueAmount: nextDueAmount,
        profit: nextProfit,
      },
      include: {
        items: { include: { medicine: true } },
        customer: true,
        staff: { select: { id: true, name: true, role: true } },
      },
    });

    return {
      id: updatedSale.id,
      invoiceNo: updatedSale.invoiceNo,
      isFullReturn: false,
      refundedAmount: finalRefundAmount,
      cashRefund,
      dueReduction,
      sale: updatedSale,
    };
  });
};
