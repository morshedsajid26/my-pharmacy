import prisma from '../../../config/db.js';
import { sendBackInStockEmail } from '../../../config/mailer.js';

export const notifyBackInStockCustomers = async (medicineIds = []) => {
  const cleanIds = [...new Set((medicineIds || []).filter(Boolean))];
  if (cleanIds.length === 0) return;

  const requests = await prisma.medicineRequest.findMany({
    where: {
      medicineId: { in: cleanIds },
      medicine: { stock: { gt: 0 } },
    },
    include: {
      customer: { select: { id: true, name: true, email: true } },
      medicine: {
        select: {
          id: true,
          name: true,
          sellingPrice: true,
          onlineDiscountPercent: true,
        },
      },
    },
  });

  if (requests.length === 0) return;

  const notifiedIds = [];
  for (const req of requests) {
    const email = req.customer?.email;
    const med = req.medicine;
    if (!med) continue;

    const discount = Number(med.onlineDiscountPercent) || 0;
    const effectivePrice =
      discount > 0
        ? Number((Number(med.sellingPrice || 0) * (1 - discount / 100)).toFixed(2))
        : Number(med.sellingPrice || 0);

    if (email) {
      await sendBackInStockEmail(email, {
        customerName: req.customer?.name || 'Valued Customer',
        medicineName: med.name,
        sellingPrice: effectivePrice,
      });
    }
    notifiedIds.push(req.id);
  }

  if (notifiedIds.length > 0) {
    await prisma.medicineRequest.deleteMany({
      where: { id: { in: notifiedIds } },
    });
  }
};
