import prisma from '../../../config/db.js';

const formatSettingsWithTiers = (setting) => {
  if (!setting) return null;
  const discountTiers = (setting.discountTiers || [])
    .map((t) => ({
      ...t,
      threshold: Number(t.threshold || 0),
      percent: Number(t.percent || 0),
    }))
    .sort((a, b) => a.threshold - b.threshold);
  return { ...setting, discountTiers };
};

export const getOwnerSettingsService = async () => {
  const setting = await prisma.storefrontSetting.findUnique({
    where: { id: 'settings' },
    include: { discountTiers: { orderBy: { threshold: 'asc' } } },
  });
  return formatSettingsWithTiers(setting);
};

export const updateOwnerSettingsService = async ({
  minOrderForFreeDelivery,
  deliveryCharge,
  deliveryChargePerKm,
  storeAddress,
  storeLat,
  storeLng,
  discountTiers,
}) => {
  const updateData = {};
  if (minOrderForFreeDelivery !== undefined) {
    updateData.minOrderForFreeDelivery = parseFloat(minOrderForFreeDelivery) || 0;
  }
  if (deliveryCharge !== undefined) {
    updateData.deliveryCharge = parseFloat(deliveryCharge) || 0;
  }
  if (deliveryChargePerKm !== undefined) {
    updateData.deliveryChargePerKm = Math.max(0, parseFloat(deliveryChargePerKm) || 0);
  }
  if (storeAddress !== undefined) {
    updateData.storeAddress = storeAddress ? String(storeAddress).trim() : null;
  }
  if (storeLat !== undefined) {
    updateData.storeLat = storeLat !== null && storeLat !== '' ? parseFloat(storeLat) : null;
  }
  if (storeLng !== undefined) {
    updateData.storeLng = storeLng !== null && storeLng !== '' ? parseFloat(storeLng) : null;
  }

  let validatedTiers = null;
  if (discountTiers !== undefined) {
    if (!Array.isArray(discountTiers)) {
      throw new Error('Discount tiers must be an array');
    }
    const tierByThreshold = new Map();
    for (const t of discountTiers) {
      const threshold = parseFloat(t?.threshold);
      const percent = parseFloat(t?.percent);
      if (
        !Number.isFinite(threshold) ||
        threshold <= 0 ||
        !Number.isFinite(percent) ||
        percent <= 0
      ) {
        throw new Error('Each discount tier must have a minimum order and discount percent greater than 0');
      }
      if (percent > 100) {
        throw new Error(`Discount percent (${percent}%) cannot exceed 100%`);
      }
      tierByThreshold.set(threshold, percent);
    }
    validatedTiers = Array.from(tierByThreshold.entries())
      .map(([threshold, percent]) => ({
        settingId: 'settings',
        threshold,
        percent,
      }))
      .sort((a, b) => a.threshold - b.threshold);
  }

  await prisma.storefrontSetting.upsert({
    where: { id: 'settings' },
    update: updateData,
    create: {
      id: 'settings',
      minOrderForFreeDelivery: parseFloat(minOrderForFreeDelivery) || 500,
      deliveryCharge: parseFloat(deliveryCharge) || 20,
      deliveryChargePerKm: deliveryChargePerKm !== undefined ? Math.max(0, parseFloat(deliveryChargePerKm) || 0) : 5,
      storeAddress: storeAddress ? String(storeAddress).trim() : null,
      storeLat: storeLat !== undefined && storeLat !== null && storeLat !== '' ? parseFloat(storeLat) : null,
      storeLng: storeLng !== undefined && storeLng !== null && storeLng !== '' ? parseFloat(storeLng) : null,
    },
  });

  if (validatedTiers !== null) {
    await prisma.discountTier.deleteMany({ where: { settingId: 'settings' } });

    if (validatedTiers.length > 0) {
      await prisma.discountTier.createMany({
        data: validatedTiers,
      });
    }
  }

  const updated = await prisma.storefrontSetting.findUnique({
    where: { id: 'settings' },
    include: { discountTiers: { orderBy: { threshold: 'asc' } } },
  });
  return formatSettingsWithTiers(updated);
};
