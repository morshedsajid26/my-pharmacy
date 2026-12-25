import prisma from '../../../config/db.js';

export const getPublicStorefrontSettingsService = async () => {
  const settings = await prisma.storefrontSetting.findUnique({
    where: { id: 'settings' },
    include: { discountTiers: { orderBy: { threshold: 'asc' } } },
  });

  if (!settings) {
    return {
      id: 'settings',
      minOrderForFreeDelivery: 500,
      deliveryCharge: 20,
      deliveryChargePerKm: 5,
      storeAddress: null,
      storeLat: null,
      storeLng: null,
      discountTiers: [],
    };
  }

  return {
    ...settings,
    discountTiers: (settings.discountTiers || [])
      .map((t) => ({
        ...t,
        threshold: Number(t.threshold || 0),
        percent: Number(t.percent || 0),
      }))
      .sort((a, b) => a.threshold - b.threshold),
  };
};
