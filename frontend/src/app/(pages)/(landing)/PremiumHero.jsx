"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  ShieldCheck,
  FileText,
  Truck,
  Sparkles,
  Pill,
  MapPin,
  Check,
  CheckCircle2,
  Thermometer,
  PackageCheck,
} from "lucide-react";

const FALLBACK_DEALS = [
  {
    id: "deal-1",
    name: "Sergel 20mg",
    company: "Healthcare Pharma",
    sellingPrice: 70,
    onlineDiscountPercent: 10,
  },
  {
    id: "deal-2",
    name: "Monas 10mg",
    company: "ACME Laboratories",
    sellingPrice: 262,
    onlineDiscountPercent: 8,
  },
  {
    id: "deal-3",
    name: "Napa Extend",
    company: "Beximco Pharma",
    sellingPrice: 24,
    onlineDiscountPercent: 5,
  },
];

const SLIDE_DURATION_MS = 5500;

export default function PremiumHero({
  customer,
  settings,
  medicines = [],
  onAuthClick,
}) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const minFreeOrder = Number(settings?.minOrderForFreeDelivery) || 500;
  const perKmRate = Number(settings?.deliveryChargePerKm ?? 5);

  const showcaseMeds = useMemo(() => {
    if (!Array.isArray(medicines) || medicines.length === 0) {
      return FALLBACK_DEALS;
    }
    const discounted = medicines.filter(
      (m) => m && Number(m.onlineDiscountPercent) > 0 && Number(m.stock) > 0,
    );
    const inStock = medicines.filter((m) => m && Number(m.stock) > 0);
    const pool = [...discounted, ...inStock, ...medicines];
    const seen = new Set();
    const picked = [];
    for (const item of pool) {
      if (item && item.id && !seen.has(item.id)) {
        seen.add(item.id);
        picked.push(item);
        if (picked.length === 3) break;
      }
    }
    return picked.length > 0 ? picked : FALLBACK_DEALS;
  }, [medicines]);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % 3);
    }, SLIDE_DURATION_MS);
    return () => clearInterval(timer);
  }, [isPaused]);

  const slides = [
    {
      id: 0,
      tabLabel: "01 · Online Savings",
      icon: Sparkles,
      badge: "Instant Online Savings • Direct Pharma Supply",
      titleStart: "Save More on Genuine",
      titleAccent: "Medicines Every Day.",
      subtitle:
        "Enjoy exclusive per-product online discounts on 100% authentic medicines from Square, Incepta, Beximco & Renata — checked by licensed pharmacists.",
    },
    {
      id: 1,
      tabLabel: "02 · GPS Express",
      icon: Truck,
      badge: "45–60 Min Express • Fair Distance Rate",
      titleStart: "Pin Your GPS Location,",
      titleAccent: "Track Live to Your Door.",
      subtitle: `Smart distance-based delivery at just ৳${perKmRate}/km from our dispensary — or enjoy 100% FREE delivery on orders ৳${minFreeOrder}+!`,
    },
    {
      id: 2,
      tabLabel: "03 · Rx Pharmacist",
      icon: FileText,
      badge: "DGDA Model Pharmacy • < 25°C Cold-Chain",
      titleStart: "Upload Prescription &",
      titleAccent: "Let Pharmacists Handle It.",
      subtitle:
        "Snap your doctor's prescription in seconds. Our A-Grade pharmacists verify every dosage, batch expiry, and temperature-sensitive item.",
    },
  ];

  const currentSlide = slides[activeSlide];

  return (
    <section
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative w-full bg-gradient-to-br from-[#F0FDFA] via-white to-[#ECFDF5] border-b border-slate-200/70 overflow-hidden"
    >
      {/* Animated Ambient Gradient Orbs */}
      <motion.div
        animate={{ x: [0, 30, 0], y: [0, -20, 0], scale: [1, 1.08, 1] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -top-28 -left-24 w-96 h-96 rounded-full bg-medical-blue-200/40 blur-3xl"
      />
      <motion.div
        animate={{ x: [0, -28, 0], y: [0, 22, 0], scale: [1, 1.1, 1] }}
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -bottom-28 right-1/4 w-[28rem] h-[28rem] rounded-full bg-emerald-200/35 blur-3xl"
      />

      {/* Architectural Dot-Grid Overlay */}
      <div
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            "radial-gradient(rgba(13, 148, 136, 0.14) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      <div className="relative z-10 max-w-[95%] xl:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* LEFT COLUMN: Interactive Tabs + Animated Story + CTAs */}
          <div className="lg:col-span-7 space-y-6">
            {/* Interactive Slide Selector Pills with Progress Bar */}
            <div className="flex flex-wrap items-center gap-2">
              {slides.map((s) => {
                const TabIcon = s.icon;
                const isActive = activeSlide === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSlide(s.id)}
                    className={`relative overflow-hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                      isActive
                        ? "bg-white text-medical-blue-700 border-medical-blue-300 shadow-sm"
                        : "bg-white/60 text-slate-500 border-slate-200/80 hover:bg-white hover:text-slate-800"
                    }`}
                  >
                    <TabIcon
                      className={`w-3.5 h-3.5 ${
                        isActive ? "text-medical-blue-600" : "text-slate-400"
                      }`}
                    />
                    <span>{s.tabLabel}</span>
                    {isActive && (
                      <motion.span
                        key={`progress-${s.id}-${isPaused ? "paused" : "live"}`}
                        initial={{ width: "0%" }}
                        animate={{ width: isPaused ? "45%" : "100%" }}
                        transition={{
                          duration: isPaused ? 0.2 : SLIDE_DURATION_MS / 1000,
                          ease: "linear",
                        }}
                        className="absolute bottom-0 left-0 h-[2.5px] bg-gradient-to-r from-medical-blue-600 to-emerald-500"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Animated Copy Stage */}
            <div className="min-h-[210px] sm:min-h-[230px] flex flex-col justify-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentSlide.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className="space-y-4"
                >
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-medical-blue-200/80 shadow-2xs w-fit">
                    <span className="flex h-2 w-2 relative shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                    <span className="text-xs font-bold text-slate-700">
                      {currentSlide.badge}
                    </span>
                  </div>

                  <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-extrabold text-slate-900 tracking-tight leading-[1.12]">
                    {currentSlide.titleStart}{" "}
                    <span className="bg-gradient-to-r from-medical-blue-600 via-teal-600 to-emerald-600 bg-clip-text text-transparent">
                      {currentSlide.titleAccent}
                    </span>
                  </h1>

                  <p className="text-sm sm:text-base text-slate-600 max-w-xl leading-relaxed">
                    {currentSlide.subtitle}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Persistent Primary & Secondary Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
              <Link
                href="/shop"
                className="relative overflow-hidden group inline-flex items-center justify-center gap-2 bg-gradient-to-r from-medical-blue-600 to-teal-600 hover:from-medical-blue-700 hover:to-teal-700 text-white px-7 py-3.5 rounded-xl font-bold text-sm shadow-lg shadow-medical-blue-600/25 hover:-translate-y-0.5 transition-all"
              >
                {/* Periodic Light Sweep */}
                <motion.span
                  aria-hidden="true"
                  animate={{ x: ["-130%", "230%"] }}
                  transition={{
                    duration: 1.4,
                    repeat: Infinity,
                    repeatDelay: 3.6,
                    ease: "easeInOut",
                  }}
                  className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent -skew-x-12"
                />
                <span className="relative z-10">Browse All Medicines</span>
                <ArrowRight className="relative z-10 w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>

              {customer ? (
                <Link
                  href="/customer-prescriptions"
                  className="inline-flex items-center justify-center gap-2 bg-white hover:bg-medical-blue-50/60 text-slate-800 border border-slate-200 hover:border-medical-blue-300 px-6 py-3.5 rounded-xl font-bold text-sm shadow-2xs transition-all cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-medical-blue-600" />
                  <span>Upload Prescription</span>
                  <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                    Fast Review
                  </span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={onAuthClick}
                  className="inline-flex items-center justify-center gap-2 bg-white hover:bg-medical-blue-50/60 text-slate-800 border border-slate-200 hover:border-medical-blue-300 px-6 py-3.5 rounded-xl font-bold text-sm shadow-2xs transition-all cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-medical-blue-600" />
                  <span>Upload Prescription</span>
                  <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                    Fast Review
                  </span>
                </button>
              )}
            </div>

            {/* Compact Trust Metrics Strip */}
            <div className="pt-1 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-medical-blue-600" />
                <span className="text-slate-800 font-bold">100%</span> Genuine
                Supply
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Thermometer className="w-4 h-4 text-teal-600" />
                <span className="text-slate-800 font-bold">&lt; 25°C</span>{" "}
                Cold-Chain
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-emerald-600" />
                Free Delivery{" "}
                <span className="text-slate-800 font-bold">
                  ৳{minFreeOrder}+
                </span>
              </span>
            </div>
          </div>

          {/* RIGHT COLUMN: Living Animated Interactive Graphic Stage (No Static Photo) */}
          <div className="lg:col-span-5 relative min-h-[380px] sm:min-h-[430px] flex items-center justify-center py-4">
            {/* Outer Rotating Orbital Ring */}
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 38, repeat: Infinity, ease: "linear" }}
              className="pointer-events-none absolute w-[300px] h-[300px] sm:w-[370px] sm:h-[370px] rounded-full border border-dashed border-medical-blue-300/60"
            />
            {/* Inner Counter-Rotating Ring */}
            <motion.div
              animate={{ rotate: -360 }}
              transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
              className="pointer-events-none absolute w-[235px] h-[235px] sm:w-[290px] sm:h-[290px] rounded-full border border-emerald-300/50"
            />

            {/* Gently Bobbing Floating Trust Chips */}
            <motion.div
              animate={{ y: [-6, 6, -6] }}
              transition={{
                duration: 4.5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="hidden sm:flex absolute top-2 right-2 z-20 bg-white/95 backdrop-blur-md border border-emerald-200/80 rounded-full px-3 py-1.5 shadow-md items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span className="text-[11px] font-bold text-slate-800">
                100% Authentic
              </span>
            </motion.div>

            <motion.div
              animate={{ y: [6, -6, 6] }}
              transition={{
                duration: 5.2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="hidden sm:flex absolute bottom-2 left-2 z-20 bg-white/95 backdrop-blur-md border border-medical-blue-200/80 rounded-full px-3 py-1.5 shadow-md items-center gap-1.5"
            >
              <PackageCheck className="w-3.5 h-3.5 text-medical-blue-600" />
              <span className="text-[11px] font-bold text-slate-800">
                DGDA #2349-D
              </span>
            </motion.div>

            {/* Interactive Animated Scene Switcher */}
            <div className="relative z-10 w-full max-w-[420px]">
              <AnimatePresence mode="wait">
                {activeSlide === 0 && (
                  <motion.div
                    key="scene-deals"
                    initial={{ opacity: 0, scale: 0.94, y: 14 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -14 }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                    className="bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-[0_24px_60px_-15px_rgba(13,148,136,0.22)] p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-xs font-extrabold text-slate-900">
                            Live Storefront Deals
                          </h3>
                          <p className="text-[10px] text-slate-400 font-medium">
                            Instant online discount per item
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Live Offers
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {showcaseMeds.map((med, idx) => {
                        const disc = Number(med.onlineDiscountPercent) || 0;
                        const mrp = Number(med.sellingPrice) || 0;
                        const netPrice =
                          disc > 0 ? mrp * (1 - disc / 100) : mrp;

                        return (
                          <motion.div
                            key={med.id || idx}
                            initial={{ opacity: 0, x: 18 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{
                              delay: 0.1 + idx * 0.12,
                              duration: 0.35,
                            }}
                            className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50/90 border border-slate-100 hover:border-medical-blue-200 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center shrink-0 overflow-hidden">
                                {med.image ? (
                                  <img
                                    src={med.image}
                                    alt={med.name}
                                    className="w-full h-full object-contain p-1"
                                  />
                                ) : (
                                  <Pill className="w-4 h-4 text-medical-blue-600" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold text-slate-900 truncate">
                                  {med.name}
                                </p>
                                <p className="text-[10px] text-slate-400 truncate">
                                  {med.company || "Authorized Pharma"}
                                </p>
                              </div>
                            </div>

                            <div className="text-right shrink-0 flex items-center gap-2">
                              <div>
                                <div className="text-xs font-black text-slate-900 font-mono">
                                  ৳{netPrice.toFixed(0)}
                                </div>
                                {disc > 0 && (
                                  <div className="text-[10px] text-slate-400 line-through font-mono">
                                    ৳{mrp.toFixed(0)}
                                  </div>
                                )}
                              </div>

                              {disc > 0 ? (
                                <motion.span
                                  initial={{ scale: 0.7 }}
                                  animate={{ scale: 1 }}
                                  transition={{
                                    delay: 0.25 + idx * 0.1,
                                    type: "spring",
                                    stiffness: 260,
                                  }}
                                  className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white shadow-xs"
                                >
                                  -{disc}%
                                </motion.span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                                  ✓ Stock
                                </span>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>

                    <div className="pt-1 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                      <span>Discount auto-applied in cart</span>
                      <Link
                        href="/shop"
                        className="text-medical-blue-600 font-bold hover:underline"
                      >
                        Explore All →
                      </Link>
                    </div>
                  </motion.div>
                )}

                {activeSlide === 1 && (
                  <motion.div
                    key="scene-gps"
                    initial={{ opacity: 0, scale: 0.94, y: 14 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -14 }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                    className="bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-[0_24px_60px_-15px_rgba(13,148,136,0.22)] p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                          <Truck className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-xs font-extrabold text-slate-900">
                            Live Delivery Tracker
                          </h3>
                          <p className="text-[10px] text-slate-400 font-medium">
                            Smart GPS distance calculation
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-full">
                        ৳{perKmRate}/km
                      </span>
                    </div>

                    {/* Animated SVG Route Map */}
                    <div className="relative rounded-2xl bg-slate-50 border border-slate-100 p-4 overflow-hidden">
                      <div className="flex items-center justify-between text-[11px] font-bold mb-2">
                        <div className="flex items-center gap-1.5 text-medical-blue-700">
                          <span className="w-2.5 h-2.5 rounded-full bg-medical-blue-600 ring-4 ring-medical-blue-100" />
                          <span>S&amp;S Store</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-emerald-700">
                          <span>Home (GPS)</span>
                          <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                        </div>
                      </div>

                      <svg
                        viewBox="0 0 320 72"
                        className="w-full h-16 overflow-visible"
                        fill="none"
                      >
                        <path
                          d="M 16 48 Q 95 6, 165 38 T 304 20"
                          stroke="#CBD5E1"
                          strokeWidth="3"
                          strokeDasharray="6 6"
                          strokeLinecap="round"
                        />
                        <motion.path
                          d="M 16 48 Q 95 6, 165 38 T 304 20"
                          stroke="#0D9488"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: [0, 1, 1] }}
                          transition={{
                            duration: 3.2,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }}
                        />
                      </svg>

                      <motion.div
                        animate={{ x: [0, 180, 0] }}
                        transition={{
                          duration: 4.4,
                          repeat: Infinity,
                          ease: "easeInOut",
                        }}
                        className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 text-white text-[10px] font-bold shadow-sm"
                      >
                        <Truck className="w-3 h-3 text-emerald-400" />
                        <span>Rider On The Way</span>
                      </motion.div>
                    </div>

                    {/* Sequential Order Status Stepper */}
                    <div className="grid grid-cols-4 gap-1.5">
                      {["Accepted", "Packed", "Shipped", "Delivered"].map(
                        (step, idx) => (
                          <motion.div
                            key={step}
                            initial={{ opacity: 0.45, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              delay: 0.15 + idx * 0.18,
                              duration: 0.35,
                            }}
                            className={`rounded-xl p-2 text-center border ${
                              idx <= 2
                                ? "bg-medical-blue-50/70 border-medical-blue-200 text-medical-blue-800"
                                : "bg-emerald-50 border-emerald-200 text-emerald-700"
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 mx-auto mb-1" />
                            <span className="text-[10px] font-bold block">
                              {step}
                            </span>
                          </motion.div>
                        ),
                      )}
                    </div>

                    <div className="pt-1 flex items-center justify-between text-[11px] font-semibold">
                      <span className="text-emerald-700">
                        Free Delivery on orders ৳{minFreeOrder}+
                      </span>
                      <span className="text-slate-400 font-mono">
                        45–60 min
                      </span>
                    </div>
                  </motion.div>
                )}

                {activeSlide === 2 && (
                  <motion.div
                    key="scene-rx"
                    initial={{ opacity: 0, scale: 0.94, y: 14 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -14 }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                    className="bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/90 shadow-[0_24px_60px_-15px_rgba(13,148,136,0.22)] p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-xs font-extrabold text-slate-900">
                            Pharmacist Rx Verification
                          </h3>
                          <p className="text-[10px] text-slate-400 font-medium">
                            A-Grade licensed quality check
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full">
                        GPP Certified
                      </span>
                    </div>

                    {/* Animated Rx Scanner Pad */}
                    <div className="relative rounded-2xl bg-slate-50 border border-slate-200/80 p-4 overflow-hidden">
                      {/* Sweeping Laser Scan Line */}
                      <motion.div
                        animate={{ y: [0, 108, 0] }}
                        transition={{
                          duration: 3,
                          repeat: Infinity,
                          ease: "easeInOut",
                        }}
                        className="pointer-events-none absolute inset-x-2 top-2 h-0.5 bg-gradient-to-r from-transparent via-teal-500 to-transparent shadow-[0_0_12px_2px_rgba(20,184,166,0.55)] z-10"
                      />

                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-teal-700 font-mono">
                            Rx #verified-doc
                          </span>
                          <span className="text-[10px] font-semibold text-slate-400">
                            Scanning dosages...
                          </span>
                        </div>
                        <div className="h-2.5 w-3/4 rounded-full bg-slate-200/90" />
                        <div className="h-2.5 w-1/2 rounded-full bg-slate-200/80" />
                        <div className="h-2.5 w-2/3 rounded-full bg-slate-200/70" />
                      </div>
                    </div>

                    {/* Staggered Verification Check Rows */}
                    <div className="space-y-2">
                      {[
                        "Authentic Batch & Expiry Verified",
                        "Cold-Chain < 25°C Maintained",
                        "Exact Generic & Dosage Matched",
                      ].map((label, idx) => (
                        <motion.div
                          key={label}
                          initial={{ opacity: 0, x: -12 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            delay: 0.12 + idx * 0.14,
                            duration: 0.3,
                          }}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-xs font-bold text-emerald-900"
                        >
                          <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                          <span>{label}</span>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
