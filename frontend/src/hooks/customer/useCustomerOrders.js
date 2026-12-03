import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api, { isCustomer } from "@/lib/api";
import toast from "react-hot-toast";

export function useCustomerOrders() {
  const queryClient = useQueryClient();

  const fetchOrders = useQuery({
    queryKey: ["customer-orders"],
    queryFn: async () => {
      const res = await api.get("/user/orders/my-orders");
      const list = res?.data !== undefined ? res.data : res;
      return Array.isArray(list) ? list : [];
    },
    enabled: isCustomer(),
    retry: false,
  });

  const createOrderMutation = useMutation({
    mutationFn: async (orderData) => {
      const res = await api.post("/user/orders", orderData);
      return res?.data || res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-orders"] });
      queryClient.invalidateQueries({ queryKey: ["customer-overview-stats"] });
    },
    onError: (error) => {
      toast.error(error.message || "Failed to place order");
    },
  });

  return {
    orders: Array.isArray(fetchOrders.data) ? fetchOrders.data : [],
    isLoading: fetchOrders.isLoading,
    isError: fetchOrders.isError,
    createOrder: createOrderMutation.mutateAsync,
    isCreating: createOrderMutation.isPending,
    refetch: fetchOrders.refetch,
  };
}

export function useCreateOnlineOrder() {
  const queryClient = useQueryClient();

  const orderMutation = useMutation({
    mutationFn: async (orderData) => {
      const res = await api.post("/user/orders", orderData);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-orders"] });
      queryClient.invalidateQueries({ queryKey: ["customer-overview-stats"] });
    },
    onError: (error) => {
      toast.error(error.message || "Failed to place order");
    },
  });

  return {
    createOrder: orderMutation.mutateAsync,
    isPlacingOrder: orderMutation.isPending,
  };
}
