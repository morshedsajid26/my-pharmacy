import { useQuery } from "@tanstack/react-query";
import api, { isStaffOrAdmin } from "@/lib/api";

export function useStaffDashboard() {
  const dashQuery = useQuery({
    queryKey: ["staff-dashboard"],
    queryFn: async () => {
      const res = await api.get("/owner/orders/staff-dashboard");
      return res?.data || res || {};
    },
    enabled: isStaffOrAdmin(),
    refetchInterval: 25000,
    retry: false,
  });

  return {
    stats: dashQuery.data || {},
    isLoading: dashQuery.isLoading,
    refetch: dashQuery.refetch,
  };
}
