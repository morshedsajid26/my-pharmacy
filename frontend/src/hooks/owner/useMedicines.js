import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api, { isStaffOrAdmin } from "@/lib/api";
import toast from "react-hot-toast";

export function useMedicines(params = {}) {
  const queryClient = useQueryClient();

  const fetchMedicines = useQuery({
    queryKey: ["medicines", params],
    queryFn: async () => {
      const res = await api.get("/owner/medicines", { params });
      return res?.data || res;
    },
    enabled: isStaffOrAdmin(),
    retry: false,
  });

  const fetchLowStock = useQuery({
    queryKey: ["medicines", "low-stock"],
    queryFn: async () => {
      const res = await api.get("/owner/medicines/low-stock");
      return res?.data || res;
    },
    enabled: isStaffOrAdmin(),
    retry: false,
  });

  const addMedicineMutation = useMutation({
    mutationFn: async (newMedicine) => {
      const res = await api.post("/owner/medicines", newMedicine);
      return res?.data || res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["medicines"] });
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      toast.success("Medicine added successfully!");
    },
    onError: (error) => {
      toast.error(error.message || "Failed to add medicine");
    },
  });

  const updateMedicineMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const res = await api.put(`/owner/medicines/${id}`, data);
      return res?.data || res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["medicines"] });
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      toast.success("Medicine updated successfully!");
    },
    onError: (error) => {
      toast.error(error.message || "Failed to update medicine");
    },
  });

  const deleteMedicineMutation = useMutation({
    mutationFn: async (id) => {
      const res = await api.delete(`/owner/medicines/${id}`);
      return res?.data || res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["medicines"] });
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      toast.success("Medicine deleted successfully!");
    },
    onError: (error) => {
      toast.error(error.message || "Failed to delete medicine");
    },
  });

  return {
    medicines: fetchMedicines.data || [],
    isLoading: fetchMedicines.isLoading,
    isError: fetchMedicines.isError,
    lowStock: fetchLowStock.data || [],
    addMedicine: addMedicineMutation.mutateAsync,
    updateMedicine: updateMedicineMutation.mutateAsync,
    deleteMedicine: deleteMedicineMutation.mutateAsync,
    isAdding: addMedicineMutation.isPending,
    isUpdating: updateMedicineMutation.isPending,
    isDeleting: deleteMedicineMutation.isPending,
    refetch: fetchMedicines.refetch,
  };
}

export function useExpiryReport() {
  const queryClient = useQueryClient();

  const expiryQuery = useQuery({
    queryKey: ["expiry-report"],
    queryFn: async () => {
      const res = await api.get("/owner/medicines/expiry-report");
      return res?.data || res;
    },
    enabled: isStaffOrAdmin(),
    retry: false,
  });

  const clearBatchMutation = useMutation({
    mutationFn: async ({ batchId, action, quantity, note }) => {
      const res = await api.post(`/owner/medicines/batches/${batchId}/clear`, {
        action,
        quantity,
        note,
      });
      return res?.data || res;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["expiry-report"] });
      queryClient.invalidateQueries({ queryKey: ["medicines"] });
      queryClient.invalidateQueries({ queryKey: ["cash-summary"] });
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      toast.success(res?.message || "Batch cleared successfully!");
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to clear batch");
    },
  });

  return {
    report: expiryQuery.data || {
      expired: [],
      critical30: [],
      warning90: [],
      summary: {
        expiredCount: 0,
        expiredUnits: 0,
        expiredLossValue: 0,
        critical30Count: 0,
        critical30Units: 0,
        warning90Count: 0,
        warning90Units: 0,
      },
    },
    isLoading: expiryQuery.isLoading,
    isError: expiryQuery.isError,
    refetch: expiryQuery.refetch,
    clearBatch: clearBatchMutation.mutateAsync,
    isClearing: clearBatchMutation.isPending,
  };
}
