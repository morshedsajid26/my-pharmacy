import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api, { isStaffOrAdmin } from "@/lib/api";
import toast from "react-hot-toast";

export function useSales(params = {}) {
  const queryClient = useQueryClient();

  const fetchSales = useQuery({
    queryKey: ["sales", params],
    queryFn: async () => {
      const res = await api.get("/owner/sales", { params });
      return res?.data || res;
    },
    enabled: isStaffOrAdmin(),
    retry: false,
  });

  const recordSaleMutation = useMutation({
    mutationFn: async (saleData) => {
      const res = await api.post("/owner/sales", saleData);
      return res?.data || res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales"] });
      queryClient.invalidateQueries({ queryKey: ["medicines"] });
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      toast.success("Sale completed successfully!");
    },
    onError: (error) => {
      toast.error(error.message || "Failed to complete sale");
    },
  });

  const returnSaleMutation = useMutation({
    mutationFn: async (payload) => {
      const isObj = typeof payload === "object" && payload !== null;
      const saleId = isObj ? payload.saleId : payload;
      const body = isObj
        ? {
            items: payload.items,
            refundAmount: payload.refundAmount,
          }
        : {};
      const res = await api.post(`/owner/sales/${saleId}/return`, body);
      return res?.data || res;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["sales"] });
      queryClient.invalidateQueries({ queryKey: ["medicines"] });
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["cash-summary"] });
      toast.success(res?.message || "Return & refund processed!");
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to process return");
    },
  });

  return {
    sales: fetchSales.data || [],
    isLoading: fetchSales.isLoading,
    isError: fetchSales.isError,
    recordSale: recordSaleMutation.mutateAsync,
    isRecording: recordSaleMutation.isPending,
    returnSale: returnSaleMutation.mutateAsync,
    isReturning: returnSaleMutation.isPending,
    refetch: fetchSales.refetch,
  };
}
