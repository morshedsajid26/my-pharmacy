import { useMutation } from "@tanstack/react-query";
import api from "@/lib/api";

export function useSignup() {
  const checkCustomerMutation = useMutation({
    mutationFn: async ({ phone, email }) => {
      const res = await api.post("/auth/customer/check", { phone, email });
      return res?.data || res;
    },
  });

  const sendVerificationOtpMutation = useMutation({
    mutationFn: async ({ email, otp }) => {
      const res = await api.post("/otp/send-verification", { email, otp });
      return res?.data || res;
    },
  });

  return {
    checkCustomerExists: checkCustomerMutation.mutateAsync,
    isChecking: checkCustomerMutation.isPending,
    sendVerificationOtp: sendVerificationOtpMutation.mutateAsync,
    isSendingOtp: sendVerificationOtpMutation.isPending,
  };
}
