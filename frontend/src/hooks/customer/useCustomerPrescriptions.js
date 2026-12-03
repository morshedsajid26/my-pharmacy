import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api, { isCustomer } from "@/lib/api";
import toast from "react-hot-toast";

export function useCustomerPrescriptions() {
  const queryClient = useQueryClient();

  const fetchPrescriptions = useQuery({
    queryKey: ["customer-prescriptions"],
    queryFn: async () => {
      const res = await api.get("/user/prescriptions/my-prescriptions");
      const list = res?.data !== undefined ? res.data : res;
      return Array.isArray(list) ? list : [];
    },
    enabled: isCustomer(),
    retry: false,
  });

  const createPrescriptionMutation = useMutation({
    mutationFn: async (data) => {
      const res = await api.post("/user/prescriptions", data);
      return res?.data || res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-prescriptions"] });
      queryClient.invalidateQueries({ queryKey: ["customer-overview-stats"] });
      toast.success("Prescription order uploaded successfully!");
    },
    onError: (error) => {
      toast.error(error.message || "Failed to upload prescription");
    },
  });

  const deletePrescriptionMutation = useMutation({
    mutationFn: async (id) => {
      const res = await api.delete(`/user/prescriptions/${id}`);
      return res?.data || res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-prescriptions"] });
      queryClient.invalidateQueries({ queryKey: ["customer-overview-stats"] });
      toast.success("Prescription deleted successfully!");
    },
    onError: (error) => {
      toast.error(error.message || "Failed to delete prescription");
    },
  });

  return {
    prescriptions: Array.isArray(fetchPrescriptions.data)
      ? fetchPrescriptions.data
      : [],
    isLoading: fetchPrescriptions.isLoading,
    isError: fetchPrescriptions.isError,
    createPrescription: createPrescriptionMutation.mutateAsync,
    isCreating: createPrescriptionMutation.isPending,
    deletePrescription: deletePrescriptionMutation.mutateAsync,
    isDeleting: deletePrescriptionMutation.isPending,
    refetch: fetchPrescriptions.refetch,
  };
}
