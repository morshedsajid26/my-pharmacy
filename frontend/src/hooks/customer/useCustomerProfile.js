import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";

export function useCustomerProfile() {
  const queryClient = useQueryClient();
  const { customer, loading, updateProfile, logoutCustomer } = useAuth();

  const updateProfileMutation = useMutation({
    mutationFn: async (payload) => {
      return await updateProfile(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-profile"] });
    },
  });

  return {
    customer,
    isLoading: loading,
    updateCustomerProfile: updateProfileMutation.mutateAsync,
    isUpdating: updateProfileMutation.isPending,
    logoutCustomer,
  };
}
