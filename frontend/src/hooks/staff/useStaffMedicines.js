import { useQuery } from "@tanstack/react-query";
import api, { isStaffOrAdmin } from "@/lib/api";

export function useStaffMedicines(params = {}) {
  const fetchMedicines = useQuery({
    queryKey: ["medicines", params],
    queryFn: async () => {
      const res = await api.get("/owner/medicines", { params });
      return res?.data || res;
    },
    enabled: isStaffOrAdmin(),
    retry: false,
  });

  return {
    medicines: fetchMedicines.data || [],
    isLoading: fetchMedicines.isLoading,
    isError: fetchMedicines.isError,
    refetch: fetchMedicines.refetch,
  };
}
