import { useQuery } from "@tanstack/react-query";
import api, { isCustomer } from "@/lib/api";

export function useCustomerOverview() {
  const fetchStats = useQuery({
    queryKey: ["customer-overview-stats"],
    queryFn: async () => {
      const res = await api.get("/user/orders/stats");
      return (
        res?.data ||
        res || {
          totalOrders: 0,
          totalSpent: 0,
          pendingOrders: 0,
          totalPrescriptions: 0,
        }
      );
    },
    enabled: isCustomer(),
    retry: false,
  });

  return {
    stats: fetchStats.data || {
      totalOrders: 0,
      totalSpent: 0,
      pendingOrders: 0,
      totalPrescriptions: 0,
    },
    isLoading: fetchStats.isLoading,
    isError: fetchStats.isError,
    refetch: fetchStats.refetch,
  };
}
