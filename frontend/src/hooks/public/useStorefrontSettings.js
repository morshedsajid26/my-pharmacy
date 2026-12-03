import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";

export function useStorefrontSettings() {
  const fetchSettings = useQuery({
    queryKey: ["storefront-settings"],
    queryFn: async () => {
      const res = await api.get("/owner/settings/storefront");
      return res?.data || res;
    },
  });

  return {
    settings: fetchSettings.data || {
      minOrderForFreeDelivery: 500,
      deliveryCharge: 20,
      discountTiers: [],
    },
    isLoading: fetchSettings.isLoading,
    isError: fetchSettings.isError,
    refetch: fetchSettings.refetch,
  };
}
