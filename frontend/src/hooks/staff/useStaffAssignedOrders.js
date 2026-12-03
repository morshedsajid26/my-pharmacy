import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api, { isStaffOrAdmin } from "@/lib/api";
import toast from "react-hot-toast";

export function useStaffAssignedOrders(status = "SHIPPED") {
  const queryClient = useQueryClient();

  const ordersQuery = useQuery({
    queryKey: ["staff-assigned-orders", status],
    queryFn: async () => {
      const res = await api.get("/owner/orders/my-assigned", {
        params: status ? { status } : {},
      });
      return res?.data || res || [];
    },
    enabled: isStaffOrAdmin(),
    refetchInterval: 20000,
    retry: false,
  });

  const completeDeliveryMutation = useMutation({
    mutationFn: async (orderId) => {
      const res = await api.put(`/owner/orders/${orderId}/deliver`);
      return res?.data || res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff-assigned-orders"] });
      queryClient.invalidateQueries({ queryKey: ["staff-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["online-orders"] });
      queryClient.invalidateQueries({ queryKey: ["sales"] });
      toast.success("Delivery marked as Delivered!");
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to complete delivery");
    },
  });

  return {
    orders: Array.isArray(ordersQuery.data) ? ordersQuery.data : [],
    isLoading: ordersQuery.isLoading,
    refetch: ordersQuery.refetch,
    completeDelivery: completeDeliveryMutation.mutateAsync,
    isCompleting: completeDeliveryMutation.isPending,
  };
}
