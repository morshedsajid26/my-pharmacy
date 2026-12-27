import prisma from '../../../config/db.js';
import { toBdDateStr } from '../../../utils/timezone.js';

export const getCustomersService = async () => {
  return await prisma.customer.findMany({
    include: {
      sales: {
        select: { id: true, invoiceNo: true, date: true, totalAmount: true, paidAmount: true, dueAmount: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
};

export const getCustomerByIdService = async (id) => {
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: { sales: true, orders: true, prescriptions: true },
  });
  if (!customer) throw new Error('Customer not found');
  return customer;
};

export const createCustomerService = async ({ name, phone, email, status = 'Regular', dueAmount = 0, totalSpent = 0, address }) => {
  const existing = await prisma.customer.findUnique({ where: { phone } });
  if (existing) throw new Error('Customer with this phone already exists');

  return await prisma.customer.create({
    data: {
      name,
      phone,
      email: email || null,
      status,
      dueAmount: parseFloat(dueAmount) || 0,
      totalSpent: parseFloat(totalSpent) || 0,
      address: address || null,
    },
  });
};

export const updateCustomerService = async (id, data) => {
  return await prisma.customer.update({
    where: { id },
    data: {
      ...(data.name && { name: data.name }),
      ...(data.phone && { phone: data.phone }),
      ...(data.email !== undefined && { email: data.email || null }),
      ...(data.status && { status: data.status }),
      ...(data.address !== undefined && { address: data.address }),
    },
  });
};

export const payCustomerDueService = async (customerId, amount, waiveAmount = 0, collectedBy = 'Owner') => {
  return await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new Error('Customer not found');

    const rawPayment = amount === undefined || amount === null || amount === '' ? 0 : parseFloat(amount);
    const rawWaive = waiveAmount === undefined || waiveAmount === null || waiveAmount === '' ? 0 : parseFloat(waiveAmount);

    if (!Number.isFinite(rawPayment) || rawPayment < 0 || !Number.isFinite(rawWaive) || rawWaive < 0) {
      throw new Error('Payment and waive amounts must be non-negative numbers');
    }

    const totalSettlement = rawPayment + rawWaive;
    if (totalSettlement <= 0) {
      throw new Error('Please enter a payment or waive amount greater than 0');
    }

    const currentDue = Number(customer.dueAmount || 0);
    if (totalSettlement > currentDue + 0.01) {
      throw new Error(`Settlement amount (৳${totalSettlement.toFixed(2)}) exceeds customer due balance (৳${currentDue.toFixed(2)})`);
    }

    const payment = Number(Math.min(currentDue, rawPayment).toFixed(2));
    const waive = Number(Math.min(Math.max(0, currentDue - payment), rawWaive).toFixed(2));
    const newDue = Number(Math.max(0, currentDue - payment - waive).toFixed(2));

    const unpaidSales = await tx.sale.findMany({
      where: { customerId, dueAmount: { gt: 0 } },
      orderBy: { date: 'asc' },
    });

    const todayBdStr = toBdDateStr();
    let remCash = payment;
    let remWaive = waive;
    let cashAppliedToTodaySales = 0;

    for (const sale of unpaidSales) {
      if (remCash <= 0 && remWaive <= 0) break;
      const saleDue = Number(sale.dueAmount || 0);
      if (saleDue <= 0) continue;

      const fromCash = Number(Math.min(remCash, saleDue).toFixed(2));
      const fromWaive = Number(Math.min(remWaive, Math.max(0, saleDue - fromCash)).toFixed(2));

      if (fromCash > 0 || fromWaive > 0) {
        if (fromCash > 0 && toBdDateStr(sale.date) === todayBdStr) {
          cashAppliedToTodaySales = Number((cashAppliedToTodaySales + fromCash).toFixed(2));
        }

        await tx.sale.update({
          where: { id: sale.id },
          data: {
            paidAmount: Number(((sale.paidAmount || 0) + fromCash).toFixed(2)),
            dueAmount: Number(Math.max(0, saleDue - fromCash - fromWaive).toFixed(2)),
            ...(fromWaive > 0
              ? {
                  totalAmount: Number(Math.max(0, (sale.totalAmount || 0) - fromWaive).toFixed(2)),
                  profit: Number(((sale.profit || 0) - fromWaive).toFixed(2)),
                }
              : {}),
          },
        });

        remCash = Number(Math.max(0, remCash - fromCash).toFixed(2));
        remWaive = Number(Math.max(0, remWaive - fromWaive).toFixed(2));
      }
    }

    const cashForDrawer = Number(Math.max(0, payment - cashAppliedToTodaySales).toFixed(2));
    if (cashForDrawer > 0 && tx.cashAdjustment) {
      await tx.cashAdjustment.create({
        data: {
          type: 'CASH_IN',
          amount: cashForDrawer,
          reason: `Due Collection — ${customer.name} (${customer.phone})`,
          date: new Date(),
          createdBy: collectedBy || 'Owner',
        },
      });
    }

    return await tx.customer.update({
      where: { id: customerId },
      data: {
        dueAmount: newDue,
        ...(waive > 0
          ? {
              totalSpent: Number(Math.max(0, (customer.totalSpent || 0) - waive).toFixed(2)),
            }
          : {}),
      },
    });
  });
};
