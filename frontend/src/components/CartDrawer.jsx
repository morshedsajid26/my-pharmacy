"use client";

import { useState, useEffect, useMemo } from "react";
import {
  ShoppingBag,
  X,
  Minus,
  Plus,
  Trash2,
  MapPin,
  Loader2,
  User,
  Crosshair,
  Navigation,
  ExternalLink,
} from "lucide-react";
import toast from "react-hot-toast";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useCreateOnlineOrder } from "@/hooks/customer/useCustomerOrders";
import { useRouter } from "next/navigation";
import {
  getCurrentDevicePosition,
  reverseGeocode,
  formatAddressWithCoordinates,
  parseLocationFromAddress,
  deduplicateAddresses,
  isSameLocation,
} from "@/lib/locationUtils";

export default function CartDrawer() {
  const { customer, updateProfile } = useAuth();
  const { createOrder } = useCreateOnlineOrder();
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
    clearCart,
    getCartTotal,
    getCartOriginalTotal,
    getProductSavings,
    getDeliveryDetails,
    ensureRoadDistance,
    getCartDeliveryCharge,
    getOrderDiscountDetails,
    getCartDiscount,
    getCartGrandTotal,
    saveCart,
    settings,
  } = useCart();

  const orderDiscountInfo = getOrderDiscountDetails();

  const [selectedAddressIndex, setSelectedAddressIndex] = useState(0);

  const savedAddressesList = useMemo(() => {
    if (!customer?.address) return [];
    const raw = [];
    try {
      const parsed = JSON.parse(customer.address);
      if (Array.isArray(parsed)) raw.push(...parsed);
      else raw.push(customer.address);
    } catch (e) {
      raw.push(customer.address);
    }
    return deduplicateAddresses(raw);
  }, [customer?.address]);

  const activeSelectedAddress = savedAddressesList[selectedAddressIndex] || savedAddressesList[0] || null;
  const deliveryInfo = getDeliveryDetails(activeSelectedAddress);

  useEffect(() => {
    if (isCartOpen && activeSelectedAddress && typeof ensureRoadDistance === "function") {
      ensureRoadDistance(activeSelectedAddress);
    }
  }, [isCartOpen, activeSelectedAddress, ensureRoadDistance]);
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [exactAddressPrompt, setExactAddressPrompt] = useState({
    isOpen: false,
    coords: null,
    houseFlat: "",
    roadBlock: "",
    areaCity: "",
    landmark: "",
  });
  const router = useRouter();

  const handleUseCurrentLocation = async () => {
    if (!customer) {
      setIsCartOpen(false);
      router.push("/login?redirect=cart");
      return toast.error("Please sign in first to save your location");
    }

    setDetectingLocation(true);
    try {
      toast.loading("Detecting device GPS location...", { id: "cart-geo" });
      const { latitude, longitude } = await getCurrentDevicePosition();
      
      toast.loading("Resolving street and area details...", { id: "cart-geo" });
      const geo = await reverseGeocode(latitude, longitude);
      toast.dismiss("cart-geo");

      setExactAddressPrompt({
        isOpen: true,
        coords: { lat: latitude, lng: longitude },
        houseFlat: geo.houseNumber ? `House ${geo.houseNumber}` : "",
        roadBlock: geo.road || "",
        areaCity: geo.area ? `${geo.area}, ${geo.city || "Dhaka"}` : (geo.readable || "Dhaka"),
        landmark: "",
      });
      toast.success("GPS pinned! Please confirm House & Flat details.");
    } catch (err) {
      toast.dismiss("cart-geo");
      toast.error(err.message || "Could not detect device location");
    } finally {
      setDetectingLocation(false);
    }
  };

  const handleSaveExactAddress = async () => {
    const parts = [];
    if (exactAddressPrompt.houseFlat.trim()) parts.push(exactAddressPrompt.houseFlat.trim());
    if (exactAddressPrompt.roadBlock.trim()) parts.push(exactAddressPrompt.roadBlock.trim());
    if (exactAddressPrompt.areaCity.trim()) parts.push(exactAddressPrompt.areaCity.trim());
    
    let fullText = parts.filter(Boolean).join(", ");
    if (exactAddressPrompt.landmark.trim()) {
      fullText += ` (${exactAddressPrompt.landmark.trim()})`;
    }

    if (!fullText.trim()) {
      fullText = "Current GPS Location";
    }

    const formatted = formatAddressWithCoordinates(
      fullText,
      exactAddressPrompt.coords.lat,
      exactAddressPrompt.coords.lng
    );

    let currentList = [];
    if (customer.address) {
      try {
        const parsed = JSON.parse(customer.address);
        if (Array.isArray(parsed)) currentList = parsed;
        else currentList = [customer.address];
      } catch {
        currentList = [customer.address];
      }
    }

    const cleanExisting = deduplicateAddresses(currentList);
    const updatedList = [formatted, ...cleanExisting.filter((a) => !isSameLocation(a, formatted))];
    
    if (typeof updateProfile === "function") {
      await updateProfile({ address: updatedList });
    }

    setSelectedAddressIndex(0);
    setExactAddressPrompt({
      isOpen: false,
      coords: null,
      houseFlat: "",
      roadBlock: "",
      areaCity: "",
      landmark: "",
    });
    toast.success("Exact delivery address saved and selected!");
  };

  if (!isCartOpen) return null;

  const renderAddressSection = () => {
    if (!customer) {
      return (
        <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 text-xs text-amber-800">
          Please sign in or register to set your delivery address.
        </div>
      );
    }

    const rawSavedAddresses = [];
    if (customer.address) {
      try {
        const parsed = JSON.parse(customer.address);
        if (Array.isArray(parsed)) {
          rawSavedAddresses.push(...parsed);
        } else {
          rawSavedAddresses.push(customer.address);
        }
      } catch (e) {
        rawSavedAddresses.push(customer.address);
      }
    }
    const savedAddresses = deduplicateAddresses(rawSavedAddresses);

    return (
      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <span>Deliver to:</span>
            <span className="text-slate-800 font-extrabold">{customer.name}</span>
          </div>

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={detectingLocation}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-medical-blue-600 hover:text-medical-blue-700 bg-medical-blue-50 hover:bg-medical-blue-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer border border-medical-blue-200/50"
            title="Detect and use current device location"
          >
            {detectingLocation ? <Loader2 size={11} className="animate-spin" /> : <Crosshair size={11} />}
            <span>Deliver Here (GPS)</span>
          </button>
        </div>

        {/* Exact Delivery Address Details Form (when GPS button is clicked) */}
        {exactAddressPrompt.isOpen && (
          <div className="bg-white p-3.5 rounded-2xl border-2 border-medical-blue-500 shadow-md space-y-3 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <MapPin size={14} className="text-medical-blue-600" />
                <span>Exact Delivery Address Details</span>
              </div>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>GPS Pinned</span>
              </span>
            </div>

            <p className="text-[11px] text-slate-500 leading-tight">
              GPS has detected your area. Please add your House/Flat number so the rider can easily reach your door:
            </p>

            <div className="space-y-2 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  House / Flat / Floor No. <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. House 14, Flat 4B, 3rd Floor"
                  value={exactAddressPrompt.houseFlat}
                  onChange={(e) => setExactAddressPrompt({ ...exactAddressPrompt, houseFlat: e.target.value })}
                  className="w-full h-9 px-3 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:border-medical-blue-500 focus:ring-1 focus:ring-medical-blue-500 outline-none"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  Road / Block / Sector
                </label>
                <input
                  type="text"
                  placeholder="e.g. Road 5, Block B, Mirpur 10"
                  value={exactAddressPrompt.roadBlock}
                  onChange={(e) => setExactAddressPrompt({ ...exactAddressPrompt, roadBlock: e.target.value })}
                  className="w-full h-9 px-3 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:border-medical-blue-500 focus:ring-1 focus:ring-medical-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  Area / City (Auto-detected from GPS)
                </label>
                <input
                  type="text"
                  value={exactAddressPrompt.areaCity}
                  onChange={(e) => setExactAddressPrompt({ ...exactAddressPrompt, areaCity: e.target.value })}
                  className="w-full h-9 px-3 border border-slate-200 bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  Landmark / Note for Rider (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Near Mosque / Beside ATM booth"
                  value={exactAddressPrompt.landmark}
                  onChange={(e) => setExactAddressPrompt({ ...exactAddressPrompt, landmark: e.target.value })}
                  className="w-full h-9 px-3 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:border-medical-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setExactAddressPrompt({ isOpen: false, coords: null, houseFlat: "", roadBlock: "", areaCity: "", landmark: "" })}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveExactAddress}
                className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-medical-blue-600 hover:bg-medical-blue-700 transition-all shadow-sm cursor-pointer"
              >
                Save & Deliver Here
              </button>
            </div>
          </div>
        )}

        {savedAddresses.length > 0 ? (
          <div className="border-t border-slate-200/50 pt-3 space-y-2">
            <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
              <MapPin size={12} className="text-slate-400" />
              <span>Select Delivery Address:</span>
            </span>

            <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
              {savedAddresses.map((addr, idx) => {
                const loc = parseLocationFromAddress(addr);
                return (
                  <label
                    key={idx}
                    className={`flex items-start justify-between gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                      selectedAddressIndex === idx
                        ? "bg-medical-blue-50/50 border-medical-blue-300 text-medical-blue-900 font-bold"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <input
                        type="radio"
                        name="checkout_address"
                        checked={selectedAddressIndex === idx}
                        onChange={() => setSelectedAddressIndex(idx)}
                        className="mt-0.5 text-medical-blue-600 focus:ring-medical-blue-500"
                      />
                      <div className="space-y-0.5 min-w-0">
                        <span className="leading-tight break-words max-w-[190px] block font-semibold text-slate-800">
                          {loc.cleanAddress}
                        </span>
                        {loc.hasCoordinates && (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            <span>GPS Pinned</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <a
                      href={loc.directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-slate-400 hover:text-medical-blue-600 p-1 shrink-0 transition-colors"
                      title="View directions on Google Maps"
                    >
                      <ExternalLink size={12} />
                    </a>
                  </label>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="border-t border-slate-200/50 pt-3 space-y-2.5">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 font-semibold space-y-1">
              <span className="block font-bold">
                ⚠️ No saved address found!
              </span>
              <p className="leading-relaxed">
                Save your current location instantly or register an address in your profile.
              </p>
            </div>
            
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={detectingLocation}
              className="w-full py-2.5 px-3 rounded-xl bg-medical-blue-600 hover:bg-medical-blue-700 text-white font-bold text-xs text-center transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {detectingLocation ? <Loader2 size={13} className="animate-spin" /> : <Crosshair size={13} />}
              <span>Use Current Device Location</span>
            </button>

            <Link
              href="/customer-profile"
              onClick={() => setIsCartOpen(false)}
              className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs text-center transition-all flex items-center justify-center gap-1.5"
            >
              <User size={12} />
              <span>Go to Profile</span>
            </Link>
          </div>
        )}
      </div>
    );
  };

  const handleCheckout = async () => {
    if (!customer) {
      setIsCartOpen(false);
      router.push("/login?redirect=cart");
      return toast.error("Please Sign In to complete your order");
    }

    if (cart.length === 0) {
      return toast.error("Your cart is empty!");
    }

    let rawSavedAddresses = [];
    if (customer.address) {
      try {
        const parsed = JSON.parse(customer.address);
        if (Array.isArray(parsed)) {
          rawSavedAddresses.push(...parsed);
        } else {
          rawSavedAddresses.push(customer.address);
        }
      } catch (e) {
        rawSavedAddresses.push(customer.address);
      }
    }
    const savedAddresses = deduplicateAddresses(rawSavedAddresses);

    if (savedAddresses.length === 0) {
      return toast.error(
        "Please add a delivery address in your profile settings before placing an order!",
      );
    }

    const finalAddress = savedAddresses[selectedAddressIndex];
    if (!finalAddress) {
      return toast.error("Please select a delivery address!");
    }

    setCheckoutLoading(true);
    try {
      const result = await createOrder({
        items: cart,
        notes,
        deliveryAddress: finalAddress,
        paymentMethod,
      });

      const isSuccess =
        result?.success ||
        result?.order ||
        result?.orderNo ||
        result?.data?.orderNo ||
        result?.data?.id ||
        result?.id;

      if (isSuccess) {
        // Clear cart from state and localStorage
        if (typeof clearCart === "function") {
          clearCart();
        } else {
          saveCart([]);
        }

        setNotes("");
        setPaymentMethod("COD");
        setIsCartOpen(false);

        const gatewayUrl = result?.gatewayUrl || result?.data?.gatewayUrl;
        if (gatewayUrl) {
          window.location.href = gatewayUrl;
        } else {
          const orderNum =
            result?.orderNo ||
            result?.data?.orderNo ||
            result?.order?.orderNo;

          toast.success(
            orderNum
              ? `Order #${orderNum} placed successfully!`
              : "Order placed successfully!",
            { duration: 5000 }
          );
          router.push("/customer-orders");
        }
      } else {
        toast.error(result?.message || "Failed to place order. Please try again.");
      }
    } catch (error) {
      console.error("Checkout error:", error);
      toast.error(error.message || "Checkout failed");
    } finally {
      setCheckoutLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] overflow-hidden font-sans">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
        onClick={() => setIsCartOpen(false)}
      />

      <div className="absolute inset-y-0 right-0 max-w-full flex z-[101]">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col justify-between h-full animate-in slide-in-from-right duration-300">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="text-medical-blue-600 w-5 h-5" />
              <h3 className="text-lg font-extrabold text-slate-900">
                Your Shopping Cart
              </h3>
            </div>
            <button
              onClick={() => setIsCartOpen(false)}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {cart.length > 0 ? (
              <>
                <div className="space-y-4">
                  {cart.map((item) => {
                    const itemPrice = Number(item?.sellingPrice) || 0;
                    const itemOriginal = Number(item?.originalPrice) || itemPrice;
                    const hasDiscount =
                      (Number(item?.onlineDiscountPercent) || 0) > 0 &&
                      itemOriginal > itemPrice;
                    const itemTotal = itemPrice * (Number(item?.quantity) || 0);

                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-4 p-3.5 bg-slate-50 rounded-2xl border border-slate-100"
                      >
                        <div className="flex-1 min-w-0">
                          <h4 className="font-extrabold text-slate-800 text-sm truncate">
                            {item.name}
                          </h4>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {item.company}
                          </p>
                          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                            <span className="text-xs font-bold text-slate-800">
                              ৳{itemPrice.toFixed(2)} each
                            </span>
                            {hasDiscount && (
                              <>
                                <span className="text-xs text-slate-400 line-through">
                                  ৳{itemOriginal.toFixed(2)}
                                </span>
                                <span className="text-[10px] font-black text-rose-600 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200">
                                  -{item.onlineDiscountPercent}%
                                </span>
                              </>
                            )}
                            <span className="text-slate-300">•</span>
                            <span className="text-xs font-black text-medical-blue-600 bg-medical-blue-50/80 px-2 py-0.5 rounded-md border border-medical-blue-100">
                              Total: ৳{Number.isInteger(itemTotal) ? itemTotal : itemTotal.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex items-center bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                            <button
                              onClick={() =>
                                updateCartQty(item.id, -1, item.stock)
                              }
                              className="p-1.5 hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
                            >
                              <Minus size={14} />
                            </button>
                            <span className="w-8 text-center text-xs font-extrabold text-slate-800">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() =>
                                updateCartQty(item.id, 1, item.stock)
                              }
                              className="p-1.5 hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
                            >
                              <Plus size={14} />
                            </button>
                          </div>

                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-500 transition-colors cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-6 border-t border-slate-100 space-y-4">
                  <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                    <MapPin size={16} className="text-slate-400" />
                    <span>Delivery & Order Notes</span>
                  </h4>
                  {renderAddressSection()}
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">
                      Add special instructions (optional):
                    </label>
                    <textarea
                      placeholder="E.g., Please ring the bell. Cash on delivery. Leave it at reception."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl p-3 text-xs focus:ring-2 focus:ring-medical-blue-500 outline-none h-20 resize-none font-medium text-slate-700"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center py-16">
                <ShoppingBag className="w-12 h-12 text-slate-200 mb-4" />
                <h4 className="font-bold text-slate-700">Your cart is empty</h4>
                <p className="text-slate-400 text-xs mt-1">
                  Browse our store and add some medicines to checkout.
                </p>
              </div>
            )}
          </div>

          {cart.length > 0 && (
            <div className="p-6 border-t border-slate-100 bg-slate-50 space-y-4">
              <div className="space-y-2.5 border-b border-slate-200/60 pb-3">
                {getProductSavings() > 0 && (
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold">Original MRP Total:</span>
                    <span className="line-through font-mono">
                      ৳{getCartOriginalTotal().toFixed(2)}
                    </span>
                  </div>
                )}

                {getProductSavings() > 0 && (
                  <div className="flex items-center justify-between text-xs text-rose-600 font-bold">
                    <span className="flex items-center gap-1">
                      <span>Product Discount Savings:</span>
                      <span className="text-[9px] bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded font-black uppercase">
                        SAVED
                      </span>
                    </span>
                    <span className="font-mono">
                      -৳{getProductSavings().toFixed(2)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-700">Subtotal:</span>
                  <span className="font-bold text-slate-900 font-mono">
                    ৳{getCartTotal().toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-500">
                    Delivery Charge:
                  </span>
                  {deliveryInfo.charge === 0 ? (
                    <span className="text-xs font-black text-emerald-600 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-100">
                      FREE
                    </span>
                  ) : (
                    <span className="font-bold text-slate-800 font-mono">
                      ৳{deliveryInfo.charge.toFixed(2)}
                    </span>
                  )}
                </div>

                {deliveryInfo.isDistanceBased && deliveryInfo.distanceKm !== null && (
                  <p className="text-[10px] text-medical-blue-700 font-semibold leading-none">
                    📍 {deliveryInfo.distanceKm.toFixed(1)} km from store × ৳{deliveryInfo.ratePerKm}/km
                  </p>
                )}

                {!deliveryInfo.isDistanceBased &&
                  deliveryInfo.charge > 0 &&
                  settings?.storeLat != null &&
                  settings?.storeLng != null && (
                    <p className="text-[10px] text-slate-500 font-medium leading-none">
                      📍 Pin GPS address above for exact ৳{deliveryInfo.ratePerKm}/km distance rate
                    </p>
                  )}

                {deliveryInfo.charge > 0 && (
                  <p className="text-[10px] text-amber-600 font-semibold leading-none">
                    💡 Add ৳
                    {(
                      settings.minOrderForFreeDelivery - getCartTotal()
                    ).toFixed(2)}{" "}
                    more for free delivery!
                  </p>
                )}

                {orderDiscountInfo.amount > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-slate-600 flex items-center gap-1.5 flex-wrap">
                      <span>Order Discount ({orderDiscountInfo.percent}%):</span>
                      <span className="text-[9px] font-black bg-emerald-500 text-white px-1.5 py-0.5 rounded uppercase tracking-wider">
                        APPLIED
                      </span>
                    </span>
                    <span className="font-bold text-emerald-600 font-mono">
                      -৳{orderDiscountInfo.amount.toFixed(2)}
                    </span>
                  </div>
                )}

                {orderDiscountInfo.nextTier && (
                  <p className="text-[10px] text-emerald-700 font-semibold leading-none">
                    🎁 Add ৳{orderDiscountInfo.remainingForNext.toFixed(2)} more to unlock{" "}
                    {orderDiscountInfo.nextTier.percent}% overall order discount!
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-slate-200/60">
                <span className="font-bold text-slate-700 text-sm">Payment Method:</span>
                <div className="grid grid-cols-2 gap-2">
                  <label className={`flex items-center justify-center gap-2 p-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${paymentMethod === 'COD' ? 'bg-medical-blue-50 border-medical-blue-400 text-medical-blue-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}>
                    <input type="radio" name="payment_method" checked={paymentMethod === 'COD'} onChange={() => setPaymentMethod('COD')} className="hidden" />
                    Cash on Delivery
                  </label>
                  <label className={`flex items-center justify-center gap-2 p-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${paymentMethod === 'SSLCOMMERZ' ? 'bg-medical-blue-50 border-medical-blue-400 text-medical-blue-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}>
                    <input type="radio" name="payment_method" checked={paymentMethod === 'SSLCOMMERZ'} onChange={() => setPaymentMethod('SSLCOMMERZ')} className="hidden" />
                    Online Payment
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="font-extrabold text-slate-700 text-base">
                  Grand Total:
                </span>
                <span className="text-2xl font-black text-slate-900 font-mono">
                  ৳{getCartGrandTotal(activeSelectedAddress).toFixed(2)}
                </span>
              </div>

              {customer ? (
                <button
                  onClick={handleCheckout}
                  disabled={checkoutLoading}
                  className="w-full h-12 rounded-xl bg-medical-blue-600 hover:bg-medical-blue-700 text-white font-bold flex items-center justify-center gap-2 shadow-lg shadow-medical-blue-600/20 disabled:opacity-50 transition-all text-base cursor-pointer"
                >
                  {checkoutLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>{paymentMethod === 'COD' ? 'Place COD Order' : 'Pay via SSLCommerz'}</>
                  )}
                </button>
              ) : (
                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    router.push("/login?redirect=cart");
                  }}
                  className="w-full h-12 rounded-xl bg-medical-blue-600 hover:bg-medical-blue-700 text-white font-bold flex items-center justify-center gap-2 shadow-lg transition-all text-base cursor-pointer"
                >
                  Sign In to Place Order
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
