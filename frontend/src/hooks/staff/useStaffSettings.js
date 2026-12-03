import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import api, { isStaff } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import toast from "react-hot-toast";

export function useStaffSettings() {
  const queryClient = useQueryClient();
  const { setUser } = useAuth();

  const fetchProfile = useQuery({
    queryKey: ["staff-profile"],
    queryFn: async () => {
      const res = await api.get("/auth/me").catch(() => api.get("/auth/profile"));
      return res?.user || res?.data?.user || null;
    },
    enabled: isStaff(),
    retry: false,
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.put("/auth/profile", payload);
      return res?.data || res;
    },
    onSuccess: (result) => {
      if (result?.success || result?.user) {
        const updatedUser = result.user;
        setUser(updatedUser);

        if (typeof window !== "undefined") {
          localStorage.setItem("user", JSON.stringify(updatedUser));
          if (result.token) {
            localStorage.setItem("token", result.token);
          }
        }
        if (result.token) {
          Cookies.set("token", result.token, { expires: 7, path: "/" });
          Cookies.set("session", result.token, { expires: 7, path: "/" });
        }
        toast.success("Account settings updated successfully!");
      }
      queryClient.invalidateQueries({ queryKey: ["staff-profile"] });
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to update account settings");
    },
  });

  return {
    profile: fetchProfile.data || null,
    isLoading: fetchProfile.isLoading,
    isError: fetchProfile.isError,
    updateProfile: updateProfileMutation.mutateAsync,
    isUpdating: updateProfileMutation.isPending,
    refetch: fetchProfile.refetch,
  };
}
