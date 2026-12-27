export function getSslCommerz() {
  return {
    init: async (dataObj) => {
      const store_id = process.env.STORE_ID || "sspha6ac73fcc979da";
      const store_passwd = process.env.STORE_PASSWORD || "sspha6ac73fcc979da@ssl";
      const isLive = process.env.IS_LIVE === "true";
      
      const url = isLive
        ? "https://securepay.sslcommerz.com/gwprocess/v4/api.php"
        : "https://sandbox.sslcommerz.com/gwprocess/v4/api.php";
      
      const formData = new URLSearchParams();
      formData.append('store_id', store_id);
      formData.append('store_passwd', store_passwd);
      
      for (const [key, value] of Object.entries(dataObj)) {
        if (value !== undefined && value !== null) {
          formData.append(key, String(value));
        }
      }
      
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: formData.toString()
        });
        
        const result = await res.json();
        return result;
      } catch (error) {
        console.error("SSLCommerz Fetch Error:", error);
        throw new Error("Failed to reach SSLCommerz gateway");
      }
    },
    validate: async (val_id) => {
      if (!val_id) {
        throw new Error("Missing SSLCommerz validation ID (val_id)");
      }
      const store_id = process.env.STORE_ID || "sspha6ac73fcc979da";
      const store_passwd = process.env.STORE_PASSWORD || "sspha6ac73fcc979da@ssl";
      const isLive = process.env.IS_LIVE === "true";

      const baseUrl = isLive
        ? "https://securepay.sslcommerz.com/validator/api/validationserverAPI.php"
        : "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php";

      const params = new URLSearchParams({
        val_id: String(val_id),
        store_id,
        store_passwd,
        format: "json",
      });

      try {
        const res = await fetch(`${baseUrl}?${params.toString()}`, {
          method: "GET",
        });
        return await res.json();
      } catch (error) {
        console.error("SSLCommerz Validate Error:", error);
        throw new Error("Failed to validate payment with SSLCommerz");
      }
    }
  };
}
