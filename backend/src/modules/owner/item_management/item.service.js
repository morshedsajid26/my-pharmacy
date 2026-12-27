import prisma from '../../../config/db.js';
import { notifyBackInStockCustomers } from './restock-notifier.js';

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

  return await prisma.medicine.findMany({
    where,
    orderBy: { createdAt: 'desc' },
  });
};

export const getLowStockMedicinesService = async () => {
  return await prisma.medicine.findMany({
    where: { stock: { lte: 10 } },
    orderBy: { stock: 'asc' },
  });
};

export const getMedicineByIdService = async (id) => {
  const medicine = await prisma.medicine.findUnique({ where: { id } });
  if (!medicine) throw new Error('Medicine not found');
  return medicine;
};

export const addMedicineService = async (data) => {
  const stock = parseInt(data.stock, 10) || 0;
  const status = stock === 0 ? 'Out of Stock' : stock <= 10 ? 'Low' : 'In Stock';

  return await prisma.medicine.create({
    data: {
      name: data.name,
      genericName: data.genericName || null,
      company: data.company,
      category: data.category || 'Tablet',
      purchasePrice: parseFloat(data.purchasePrice) || 0,
      sellingPrice: parseFloat(data.sellingPrice) || 0,
      onlineDiscountPercent: Math.max(0, Math.min(100, parseFloat(data.onlineDiscountPercent) || 0)),
      stock,
      expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
      image: data.image || null,
      status,
    },
  });
};

export const updateMedicineService = async (id, data) => {
  const existing = await prisma.medicine.findUnique({ where: { id } });
  if (!existing) throw new Error('Medicine not found');

  const stock = data.stock !== undefined ? parseInt(data.stock, 10) : existing.stock;
  const status = stock === 0 ? 'Out of Stock' : stock <= 10 ? 'Low' : 'In Stock';

  const updatePayload = {
    name: data.name !== undefined ? data.name : existing.name,
    genericName: data.genericName !== undefined ? (data.genericName || null) : existing.genericName,
    company: data.company !== undefined ? data.company : existing.company,
    category: data.category !== undefined ? (data.category || 'Tablet') : existing.category,
    purchasePrice: data.purchasePrice !== undefined ? (parseFloat(data.purchasePrice) || 0) : existing.purchasePrice,
    sellingPrice: data.sellingPrice !== undefined ? (parseFloat(data.sellingPrice) || 0) : existing.sellingPrice,
    onlineDiscountPercent: data.onlineDiscountPercent !== undefined
      ? Math.max(0, Math.min(100, parseFloat(data.onlineDiscountPercent) || 0))
      : (existing.onlineDiscountPercent || 0),
    stock,
    status,
    expiryDate: data.expiryDate !== undefined ? (data.expiryDate ? new Date(data.expiryDate) : null) : existing.expiryDate,
    image: data.image !== undefined ? (data.image || null) : existing.image,
  };

  const updated = await prisma.medicine.update({
    where: { id },
    data: updatePayload,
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
