import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import api, { isOwner } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export function useOwnerSettings() {
  const queryClient = useQueryClient();

  const fetchSettings = useQuery({
    queryKey: ["owner-settings"],
    queryFn: async () => {
      const res = await api.get("/owner/settings");
      return res?.data || res;
    },
    enabled: isOwner(),
    retry: false,
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (settingsData) => {
      const res = await api.put("/owner/settings", settingsData);
      return res?.data || res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["owner-settings"] });
      queryClient.invalidateQueries({ queryKey: ["storefront-settings"] });
    },
  });

  return {
    settings: fetchSettings.data || null,
    isLoading: fetchSettings.isLoading,
    isError: fetchSettings.isError,
    updateSettings: updateSettingsMutation.mutateAsync,
    isUpdating: updateSettingsMutation.isPending,
    refetch: fetchSettings.refetch,
  };
}

export function useOwnerProfile() {
  const queryClient = useQueryClient();
  const { setUser } = useAuth();

  const fetchProfile = useQuery({
    queryKey: ["owner-profile"],
    queryFn: async () => {
      const res = await api.get("/auth/me").catch(() => api.get("/auth/profile"));
      return res?.user || res?.customer || res?.data?.user || null;
    },
    enabled: isOwner(),
    retry: false,
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.put("/auth/profile", payload);
      return res?.data || res;
    },
    onSuccess: (result) => {
      if (result?.success || result?.user) {
        const updatedUser = result.user || result.customer;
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
      }
      queryClient.invalidateQueries({ queryKey: ["owner-profile"] });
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
