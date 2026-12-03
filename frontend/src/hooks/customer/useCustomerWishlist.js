import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api, { isCustomer } from "@/lib/api";
import toast from "react-hot-toast";

export function useCustomerWishlist() {
  const queryClient = useQueryClient();

  const fetchWishlist = useQuery({
    queryKey: ["customer-wishlist"],
    queryFn: async () => {
      const res = await api.get("/user/requests/wishlist");
      const list = res?.data !== undefined ? res.data : res;
      return Array.isArray(list) ? list : [];
    },
    enabled: isCustomer(),
    retry: false,
  });

  const addRequestMutation = useMutation({
    mutationFn: async (medicineId) => {
      const res = await api.post("/user/requests", { medicineId });
      return res?.data || res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-wishlist"] });
      toast.success("Added to medicine requests wishlist!");
    },
    onError: (error) => {
      toast.error(error.message || "Failed to add request");
    },
  });

  const removeRequestMutation = useMutation({
    mutationFn: async (medicineId) => {
      const res = await api.delete(`/user/requests/${medicineId}`);
      return res?.data || res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-wishlist"] });
      toast.success("Removed from wishlist");
    },
    onError: (error) => {
      toast.error(error.message || "Failed to remove request");
    },
  });

  return {
    wishlist: Array.isArray(fetchWishlist.data) ? fetchWishlist.data : [],
    isLoading: fetchWishlist.isLoading,
    addRequest: addRequestMutation.mutateAsync,
    removeRequest: removeRequestMutation.mutateAsync,
    refetch: fetchWishlist.refetch,
  };
}
