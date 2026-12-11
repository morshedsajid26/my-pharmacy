import prisma from '../../../config/db.js';

export const getDashboardSummaryService = async () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const startOfYear = new Date(today.getFullYear(), 0, 1);

  const [
    todaySales,
    todayPurchase,
    medicines,
    totalDeliveryChargeAgg,
    monthlyOnlineSalesAgg,
    monthlyShopSalesAgg,
    monthlyPurchaseAgg,
    yearlyOnlineSalesAgg,
    yearlyShopSalesAgg,
    yearlyPurchaseAgg,
    totalTransactions,
    monthlyTransactions,
  ] = await Promise.all([
    prisma.sale.aggregate({
      where: { date: { gte: today } },
      _sum: { totalAmount: true, profit: true },
    }),
    prisma.purchase.aggregate({
      where: { date: { gte: today } },
      _sum: { totalAmount: true },
    }),
    prisma.medicine.findMany({
      select: { stock: true, purchasePrice: true, status: true },
    }),
    prisma.onlineOrder.aggregate({
      where: { status: { in: ['DELIVERED', 'APPROVED'] } },
      _sum: { deliveryCharge: true },
    }),
    prisma.sale.aggregate({
      where: { date: { gte: startOfMonth }, isOnline: true },
      _sum: { totalAmount: true, profit: true },
    }),
    prisma.sale.aggregate({
      where: { date: { gte: startOfMonth }, isOnline: false },
      _sum: { totalAmount: true, profit: true },
    }),
    prisma.purchase.aggregate({
      where: { date: { gte: startOfMonth } },
      _sum: { totalAmount: true },
    }),
    prisma.sale.aggregate({
      where: { date: { gte: startOfYear }, isOnline: true },
      _sum: { totalAmount: true, profit: true },
    }),
    prisma.sale.aggregate({
      where: { date: { gte: startOfYear }, isOnline: false },
      _sum: { totalAmount: true, profit: true },
    }),
    prisma.purchase.aggregate({
      where: { date: { gte: startOfYear } },
      _sum: { totalAmount: true },
    }),
    prisma.sale.count(),
    prisma.sale.count({ where: { date: { gte: startOfMonth } } }),
  ]);

  const totalStockValue = medicines.reduce((acc, med) => acc + med.stock * med.purchasePrice, 0);
  const lowStockCount = medicines.filter((m) => m.stock > 0 && m.stock <= 10).length;
  const stockOutCount = medicines.filter((m) => m.stock === 0).length;

  const mOnlineSales = monthlyOnlineSalesAgg._sum.totalAmount || 0;
  const mShopSales = monthlyShopSalesAgg._sum.totalAmount || 0;
  const mOnlineProfit = monthlyOnlineSalesAgg._sum.profit || 0;
  const mShopProfit = monthlyShopSalesAgg._sum.profit || 0;

  const yOnlineSales = yearlyOnlineSalesAgg._sum.totalAmount || 0;
  const yShopSales = yearlyShopSalesAgg._sum.totalAmount || 0;
  const yOnlineProfit = yearlyOnlineSalesAgg._sum.profit || 0;
  const yShopProfit = yearlyShopSalesAgg._sum.profit || 0;

  return {
    todaySales: todaySales._sum.totalAmount || 0,
    todayProfit: todaySales._sum.profit || 0,
    todayPurchase: todayPurchase._sum.totalAmount || 0,
    monthlySales: mOnlineSales + mShopSales,
    monthlyPurchase: monthlyPurchaseAgg._sum.totalAmount || 0,
    monthlyProfit: mOnlineProfit + mShopProfit,
    monthlyOnlineSales: mOnlineSales,
    monthlyShopSales: mShopSales,
    yearlySales: yOnlineSales + yShopSales,
    yearlyPurchase: yearlyPurchaseAgg._sum.totalAmount || 0,
    yearlyProfit: yOnlineProfit + yShopProfit,
    yearlyOnlineSales: yOnlineSales,
    yearlyShopSales: yShopSales,
    totalStockValue,
    lowStockCount,
    stockOutCount,
    totalMedicines: medicines.length,
    totalTransactions,
    monthlyTransactions,
    totalDeliveryCharge: totalDeliveryChargeAgg._sum.deliveryCharge || 0,
  };
};

export const getChartDataService = async (range = 'month', reqYear, reqMonth) => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const chartData = [];
  const now = new Date();

  if (range === 'day') {
    const targetYear = reqYear ? parseInt(reqYear, 10) : now.getFullYear();
    const targetMonth = reqMonth !== undefined && reqMonth !== null ? parseInt(reqMonth, 10) : now.getMonth();

    // If current year and month, only calculate days that have occurred up to today; otherwise, full month days
    const isCurrentMonth = targetYear === now.getFullYear() && targetMonth === now.getMonth();
    const daysToShow = isCurrentMonth ? now.getDate() : new Date(targetYear, targetMonth + 1, 0).getDate();

    const startOfMonth = new Date(targetYear, targetMonth, 1, 0, 0, 0, 0);
    const endOfPeriod = isCurrentMonth
      ? new Date(targetYear, targetMonth, now.getDate() + 1, 0, 0, 0, 0)
      : new Date(targetYear, targetMonth + 1, 1, 0, 0, 0, 0);

    const [monthSales, monthPurchases, monthExpenses] = await Promise.all([
      prisma.sale.findMany({
        where: {
          date: {
            gte: startOfMonth,
            lt: endOfPeriod,
          },
        },
        select: {
          date: true,
          totalAmount: true,
          profit: true,
          isOnline: true,
        },
      }),
      prisma.purchase.findMany({
        where: {
          date: {
            gte: startOfMonth,
            lt: endOfPeriod,
          },
        },
        select: {
          date: true,
          totalAmount: true,
        },
      }),
      prisma.expense
        ? prisma.expense.findMany({
            where: {
              date: {
                gte: startOfMonth,
                lt: endOfPeriod,
              },
            },
            select: {
              date: true,
              amount: true,
            },
          }).catch(() => [])
        : Promise.resolve([]),
    ]);

    const monthName = months[targetMonth];

    for (let day = 1; day <= daysToShow; day++) {
      const dayDate = new Date(targetYear, targetMonth, day);

      const daySales = monthSales.filter((s) => new Date(s.date).getDate() === day);
      const dayPurchases = monthPurchases.filter((p) => new Date(p.date).getDate() === day);
      const dayExpenses = monthExpenses.filter((e) => new Date(e.date).getDate() === day);

      const onlineAmt = daySales
        .filter((s) => s.isOnline)
        .reduce((sum, s) => sum + (s.totalAmount || 0), 0);
      const shopAmt = daySales
        .filter((s) => !s.isOnline)
        .reduce((sum, s) => sum + (s.totalAmount || 0), 0);
      const grossProfit = daySales.reduce((sum, s) => sum + (s.profit || 0), 0);
      const dayExpense = dayExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
      const totalPurchase = dayPurchases.reduce((sum, p) => sum + (p.totalAmount || 0), 0);

      const label = `${day} ${monthName}`;

      chartData.push({
        name: label,
        day,
        date: dayDate.toISOString().split('T')[0],
        sales: onlineAmt + shopAmt,
        onlineSales: onlineAmt,
        shopSales: shopAmt,
        purchase: totalPurchase,
        expenses: dayExpense,
        grossProfit,
        profit: grossProfit - dayExpense,
      });
    }
  } else if (range === 'year') {
    const currentYear = now.getFullYear();
    for (let i = 4; i >= 0; i--) {
      const year = currentYear - i;
      const yearDate = new Date(year, 0, 1);
      const nextYearDate = new Date(year + 1, 0, 1);

      const [yearlyOnlineSales, yearlyShopSales, yearlyPurchase, yearlyExpenseAgg] = await Promise.all([
        prisma.sale.aggregate({
          where: { date: { gte: yearDate, lt: nextYearDate }, isOnline: true },
          _sum: { totalAmount: true, profit: true },
        }),
        prisma.sale.aggregate({
          where: { date: { gte: yearDate, lt: nextYearDate }, isOnline: false },
          _sum: { totalAmount: true, profit: true },
        }),
        prisma.purchase.aggregate({
          where: { date: { gte: yearDate, lt: nextYearDate } },
          _sum: { totalAmount: true },
        }),
        prisma.expense
          ? prisma.expense.aggregate({
              where: { date: { gte: yearDate, lt: nextYearDate } },
              _sum: { amount: true },
            }).catch(() => ({ _sum: { amount: 0 } }))
          : Promise.resolve({ _sum: { amount: 0 } }),
      ]);

      const onlineAmt = yearlyOnlineSales._sum.totalAmount || 0;
      const shopAmt = yearlyShopSales._sum.totalAmount || 0;
      const grossProfit = (yearlyOnlineSales._sum.profit || 0) + (yearlyShopSales._sum.profit || 0);
      const yearlyExpense = yearlyExpenseAgg._sum.amount || 0;

      chartData.push({
        name: String(year),
        sales: onlineAmt + shopAmt,
        onlineSales: onlineAmt,
        shopSales: shopAmt,
        purchase: yearlyPurchase._sum.totalAmount || 0,
        expenses: yearlyExpense,
        grossProfit,
        profit: grossProfit - yearlyExpense,
      });
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonthDate = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);

      const [monthlyOnlineSales, monthlyShopSales, monthlyPurchase, monthlyExpenseAgg] = await Promise.all([
        prisma.sale.aggregate({
          where: { date: { gte: monthDate, lt: nextMonthDate }, isOnline: true },
          _sum: { totalAmount: true, profit: true },
        }),
        prisma.sale.aggregate({
          where: { date: { gte: monthDate, lt: nextMonthDate }, isOnline: false },
          _sum: { totalAmount: true, profit: true },
        }),
        prisma.purchase.aggregate({
          where: { date: { gte: monthDate, lt: nextMonthDate } },
          _sum: { totalAmount: true },
        }),
        prisma.expense
          ? prisma.expense.aggregate({
              where: { date: { gte: monthDate, lt: nextMonthDate } },
              _sum: { amount: true },
            }).catch(() => ({ _sum: { amount: 0 } }))
          : Promise.resolve({ _sum: { amount: 0 } }),
      ]);

      const onlineAmt = monthlyOnlineSales._sum.totalAmount || 0;
      const shopAmt = monthlyShopSales._sum.totalAmount || 0;
      const grossProfit = (monthlyOnlineSales._sum.profit || 0) + (monthlyShopSales._sum.profit || 0);
      const monthlyExpense = monthlyExpenseAgg._sum.amount || 0;

      chartData.push({
        name: months[monthDate.getMonth()],
        sales: onlineAmt + shopAmt,
        onlineSales: onlineAmt,
        shopSales: shopAmt,
        purchase: monthlyPurchase._sum.totalAmount || 0,
        expenses: monthlyExpense,
        grossProfit,
        profit: grossProfit - monthlyExpense,
      });
    }
  }

  const categoryCounts = await prisma.medicine.groupBy({
    by: ['category'],
    _count: { id: true },
  });

  const categoryData = categoryCounts.map((c) => ({
    name: c.category,
    value: c._count.id,
  }));

  return {
    monthlyData: chartData,
    categoryData: categoryData.length > 0 ? categoryData : [{ name: 'Tablet', value: 0 }],
  };
};

export const getDailyLedgerService = async (year, month) => {
  const startDate = new Date(year, month, 1);
  const endDate = new Date(year, month + 1, 1);

  const [sales, purchases, expenses] = await Promise.all([
    prisma.sale.findMany({
      where: { date: { gte: startDate, lt: endDate } },
      select: { date: true, totalAmount: true, profit: true, isOnline: true },
    }),
    prisma.purchase.findMany({
      where: { date: { gte: startDate, lt: endDate } },
      select: { date: true, totalAmount: true },
    }),
    prisma.expense
      ? prisma.expense.findMany({
          where: { date: { gte: startDate, lt: endDate } },
          select: { date: true, amount: true },
        }).catch(() => [])
      : Promise.resolve([]),
  ]);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const ledger = Array.from({ length: daysInMonth }, (_, index) => ({
    day: index + 1,
    sales: 0,
    onlineSales: 0,
    shopSales: 0,
    purchases: 0,
    expenses: 0,
    grossProfit: 0,
    profit: 0,
    transactions: 0,
  }));

  sales.forEach((sale) => {
    const day = new Date(sale.date).getDate();
    if (day >= 1 && day <= daysInMonth) {
      ledger[day - 1].sales += sale.totalAmount;
      if (sale.isOnline) {
        ledger[day - 1].onlineSales += sale.totalAmount;
      } else {
        ledger[day - 1].shopSales += sale.totalAmount;
      }
      ledger[day - 1].grossProfit += sale.profit;
      ledger[day - 1].transactions += 1;
    }
  });

  purchases.forEach((purchase) => {
    const day = new Date(purchase.date).getDate();
    if (day >= 1 && day <= daysInMonth) {
      ledger[day - 1].purchases += purchase.totalAmount;
    }
  });

  expenses.forEach((expense) => {
    const day = new Date(expense.date).getDate();
    if (day >= 1 && day <= daysInMonth) {
      ledger[day - 1].expenses += expense.amount || 0;
    }
  });

  ledger.forEach((row) => {
    row.profit = row.grossProfit - row.expenses;
  });

  return ledger;
};

export const getTopSellingMedicinesService = async () => {
  const topSales = await prisma.saleItem.groupBy({
    by: ['medicineId'],
    _sum: {
      quantity: true,
      totalPrice: true,
    },
    orderBy: {
      _sum: {
        quantity: 'desc',
      },
    },
    take: 5,
  });

  return await Promise.all(
    topSales.map(async (item) => {
      const medicine = await prisma.medicine.findUnique({
        where: { id: item.medicineId },
        select: { name: true, category: true, company: true },
      });
      return {
        id: item.medicineId,
        name: medicine?.name || 'Unknown',
        category: medicine?.category || 'Unknown',
        company: medicine?.company || 'Unknown',
        quantitySold: item._sum.quantity || 0,
        totalRevenue: item._sum.totalPrice || 0,
      };
    })
  );
};

export const getTopProfitableMedicinesService = async () => {
  const saleItems = await prisma.saleItem.findMany({
    select: {
      medicineId: true,
      quantity: true,
      totalPrice: true,
      medicine: {
        select: {
          name: true,
          category: true,
          company: true,
          purchasePrice: true,
        },
      },
    },
  });

  const profitMap = {};
  for (const item of saleItems) {
    if (!item.medicine) continue;
    const profit = item.totalPrice - item.medicine.purchasePrice * item.quantity;
    if (!profitMap[item.medicineId]) {
      profitMap[item.medicineId] = {
        id: item.medicineId,
        name: item.medicine.name,
        category: item.medicine.category,
        company: item.medicine.company,
        quantitySold: 0,
        totalRevenue: 0,
        totalProfit: 0,
      };
    }
    profitMap[item.medicineId].quantitySold += item.quantity;
    profitMap[item.medicineId].totalRevenue += item.totalPrice;
    profitMap[item.medicineId].totalProfit += profit;
  }

  return Object.values(profitMap)
    .sort((a, b) => b.totalProfit - a.totalProfit)
    .slice(0, 5);
};

export const getExpiringMedicinesService = async () => {
  const threeMonthsLater = new Date();
  threeMonthsLater.setMonth(threeMonthsLater.getMonth() + 3);

  return await prisma.medicine.findMany({
    where: {
      expiryDate: {
        not: null,
        lte: threeMonthsLater,
      },
    },
    orderBy: {
      expiryDate: 'asc',
    },
    take: 5,
  });
};

export const getUnsoldMedicinesService = async () => {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const soldRecent = await prisma.saleItem.findMany({
    where: {
      createdAt: {
        gte: thirtyDaysAgo,
      },
    },
    select: {
      medicineId: true,
    },
    distinct: ['medicineId'],
  });

  const soldIds = soldRecent.map((item) => item.medicineId);

  return await prisma.medicine.findMany({
    where: {
      id: {
        notIn: soldIds,
      },
      stock: {
        gt: 0,
      },
    },
    orderBy: {
      stock: 'desc',
    },
    take: 5,
  });
};

export const getLedgerYearsService = async () => {
  const [earliestSale, earliestPurchase] = await Promise.all([
    prisma.sale.findFirst({
      orderBy: { date: 'asc' },
      select: { date: true },
    }),
    prisma.purchase.findFirst({
      orderBy: { date: 'asc' },
      select: { date: true },
    }),
  ]);

  const currentYear = new Date().getFullYear();
  let startYear = currentYear;

  if (earliestSale?.date) {
    startYear = Math.min(startYear, new Date(earliestSale.date).getFullYear());
  }
  if (earliestPurchase?.date) {
    startYear = Math.min(startYear, new Date(earliestPurchase.date).getFullYear());
  }

  if (startYear > currentYear || startYear < 2000) {
    startYear = 2024;
  }

  const years = [];
  for (let y = currentYear; y >= startYear; y--) {
    years.push(y);
  }
  return years;
};

