"use client";

import { motion } from "framer-motion";
import { ShieldCheck, Truck, Award, Clock } from "lucide-react";

export default function PremiumFeatures() {
  const features = [
    {
      id: 1,
      title: "100% Authentic Sourcing",
      desc: "Procured directly from authorized pharmaceutical manufacturers.",
      icon: ShieldCheck,
      iconStyle:
        "bg-medical-blue-50 text-medical-blue-600 border-medical-blue-100",
    },
    {
      id: 2,
      title: "Fast GPS-Tracked Dispatch",
      desc: "Sealed medical-grade delivery across all major Dhaka zones.",
      icon: Truck,
      iconStyle: "bg-sky-50 text-sky-600 border-sky-100",
    },
    {
      id: 3,
      title: "A-Grade Pharmacist Desk",
      desc: "Every prescription is verified for dosage and interaction safety.",
      icon: Award,
      iconStyle: "bg-emerald-50 text-emerald-600 border-emerald-100",
    },
    {
      id: 4,
      title: "24/7 Clinical Support",
      desc: "Dedicated helpline for urgent medication and refill inquiries.",
      icon: Clock,
      iconStyle: "bg-amber-50 text-amber-600 border-amber-100",
    },
  ];

  return (
    <section className="bg-slate-50/70 border-b border-slate-200/80">
      <div className="max-w-[95%] xl:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: index * 0.08 }}
                whileHover={{ y: -4 }}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 flex items-start gap-3.5 shadow-2xs hover:border-medical-blue-300 hover:shadow-md transition-all group"
              >
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${feature.iconStyle}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {feature.title}
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed mt-1">
                    {feature.desc}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
