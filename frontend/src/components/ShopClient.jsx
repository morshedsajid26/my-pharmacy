"use client";

import { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Package, Loader2, SlidersHorizontal, X } from "lucide-react";

import { usePublicMedicines } from "@/hooks/public/usePublicMedicines";
import { useCustomerWishlist } from "@/hooks/customer/useCustomerWishlist";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import toast from "react-hot-toast";

import MedicineCard from "@/app/(pages)/(landing)/MedicineCard";
import Pagination from "@/components/Pagination";
import ProductDetailModal from "@/components/ProductDetailModal";
import FilterDirectory from "@/components/FilterDirectory";

const getEffectivePrice = (med) => {
  const basePrice = Number(med?.sellingPrice) || 0;
  const discount = Number(med?.onlineDiscountPercent) || 0;
  if (discount > 0) {
    return Number((basePrice * (1 - discount / 100)).toFixed(2));
  }
  return basePrice;
};

function ShopContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("search") || "";
  const categoryParam = searchParams.get("category") || "";
  const companyParam = searchParams.get("company") || "";

  const { customer } = useAuth();
  const { cart, addToCart } = useCart();
  const { medicines = [], isLoading: medicinesLoading } = usePublicMedicines();
  const {
    wishlist = [],
    isLoading: wishlistLoading,
    addRequest,
  } = useCustomerWishlist();

  // Filters & Sorting State
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [selectedCategories, setSelectedCategories] = useState(() =>
    categoryParam ? [categoryParam] : []
  );
  const [selectedCompanies, setSelectedCompanies] = useState(() =>
    companyParam ? [companyParam] : []
  );
  const [selectedGenerics, setSelectedGenerics] = useState([]);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [onDiscountOnly, setOnDiscountOnly] = useState(false);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [isFiltersOpen, setIsFiltersOpen] = useState(true);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 12;

  // Selected purchase quantity per medicine card
  const [selectedQuantities, setSelectedQuantities] = useState({});
  const [viewingMedicine, setViewingMedicine] = useState(null);

  // Keep local search synced when header URL search changes
  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  // Lock background scroll & handle Escape when mobile filter drawer is open
  useEffect(() => {
    if (!isMobileFilterOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsMobileFilterOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMobileFilterOpen]);

  // Reset to page 1 when search or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    localSearch,
    selectedCategories,
    selectedCompanies,
    selectedGenerics,
    inStockOnly,
    onDiscountOnly,
    minPrice,
    maxPrice,
  ]);

  const parsedMinPrice =
    minPrice !== "" && !Number.isNaN(Number(minPrice)) ? Number(minPrice) : null;
  const parsedMaxPrice =
    maxPrice !== "" && !Number.isNaN(Number(maxPrice)) ? Number(maxPrice) : null;

  const matchesFilters = useCallback(
    (med, omitKey = null) => {
      if (omitKey !== "search") {
        const query = localSearch.toLowerCase().trim();
        if (query) {
          const hit =
            med.name?.toLowerCase().includes(query) ||
            med.genericName?.toLowerCase().includes(query) ||
            med.company?.toLowerCase().includes(query) ||
            med.category?.toLowerCase().includes(query);
          if (!hit) return false;
        }
      }

      if (
        omitKey !== "category" &&
        selectedCategories.length > 0 &&
        !selectedCategories.includes(med.category)
      ) {
        return false;
      }

      if (
        omitKey !== "company" &&
        selectedCompanies.length > 0 &&
        !selectedCompanies.includes(med.company)
      ) {
        return false;
      }

      if (
        omitKey !== "generic" &&
        selectedGenerics.length > 0 &&
        !selectedGenerics.includes(med.genericName)
      ) {
        return false;
      }

      if (
        omitKey !== "inStock" &&
        inStockOnly &&
        (Number(med.stock) || 0) <= 0
      ) {
        return false;
      }

      if (
        omitKey !== "discount" &&
        onDiscountOnly &&
        (Number(med.onlineDiscountPercent) || 0) <= 0
      ) {
        return false;
      }

      if (omitKey !== "price") {
        const price = getEffectivePrice(med);
        if (parsedMinPrice !== null && price < parsedMinPrice) return false;
        if (parsedMaxPrice !== null && price > parsedMaxPrice) return false;
      }

      return true;
    },
    [
      localSearch,
      selectedCategories,
      selectedCompanies,
      selectedGenerics,
      inStockOnly,
      onDiscountOnly,
      parsedMinPrice,
      parsedMaxPrice,
    ]
  );

  // Faceted option lists with live counts
  const categoryOptions = useMemo(() => {
    const names = [...new Set(medicines.map((m) => m.category).filter(Boolean))];
    const pool = medicines.filter((m) => matchesFilters(m, "category"));
    return names.map((name) => ({
      name,
      count: pool.filter((m) => m.category === name).length,
    }));
  }, [medicines, matchesFilters]);

  const companyOptions = useMemo(() => {
    const names = [...new Set(medicines.map((m) => m.company).filter(Boolean))];
    const pool = medicines.filter((m) => matchesFilters(m, "company"));
    return names.map((name) => ({
      name,
      count: pool.filter((m) => m.company === name).length,
    }));
  }, [medicines, matchesFilters]);

  const genericOptions = useMemo(() => {
    const names = [
      ...new Set(medicines.map((m) => m.genericName).filter(Boolean)),
    ];
    const pool = medicines.filter((m) => matchesFilters(m, "generic"));
    return names.map((name) => ({
      name,
      count: pool.filter((m) => m.genericName === name).length,
    }));
  }, [medicines, matchesFilters]);

  const inStockCount = useMemo(
    () =>
      medicines.filter(
        (m) => (Number(m.stock) || 0) > 0 && matchesFilters(m, "inStock")
      ).length,
    [medicines, matchesFilters]
  );

  const discountCount = useMemo(
    () =>
      medicines.filter(
        (m) =>
          (Number(m.onlineDiscountPercent) || 0) > 0 &&
          matchesFilters(m, "discount")
      ).length,
    [medicines, matchesFilters]
  );

  // Filtered medicines
  const filteredMedicines = useMemo(() => {
    return medicines.filter((med) => matchesFilters(med));
  }, [medicines, matchesFilters]);

  // Paginated slice
  const paginatedMedicines = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredMedicines.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredMedicines, currentPage]);

  const totalPages = Math.ceil(filteredMedicines.length / ITEMS_PER_PAGE);

  const toggleItem = (setter, value) => {
    setter((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  };

  const resetAllFilters = () => {
    setLocalSearch("");
    setSelectedCategories([]);
    setSelectedCompanies([]);
    setSelectedGenerics([]);
    setInStockOnly(false);
    setOnDiscountOnly(false);
    setMinPrice("");
    setMaxPrice("");
    if (searchQuery) {
      router.push("/shop");
    }
  };

  const hasPriceFilter = minPrice !== "" || maxPrice !== "";
  const activeFilterCount =
    (localSearch.trim() ? 1 : 0) +
    selectedCategories.length +
    selectedCompanies.length +
    selectedGenerics.length +
    (inStockOnly ? 1 : 0) +
    (onDiscountOnly ? 1 : 0) +
    (hasPriceFilter ? 1 : 0);

  // Handle restock request via custom hook
  const handleRequestRestock = async (medicineId) => {
    if (!customer) {
      toast.error("Please sign in to request medicine restock");
      router.push("/login");
      return;
    }
    try {
      await addRequest(medicineId);
    } catch (error) {
      console.error("Restock request error:", error);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 lg:py-10">
      {/* Page Title, Count & Desktop Sort */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-6 mb-4 sm:mb-6 lg:mb-8 border-b border-slate-200/80">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900 tracking-tight">
              Medicine Directory
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 sm:mt-1">
              Browse DGDA-approved prescription &amp; OTC pharmaceuticals
            </p>
          </div>
          <span className="lg:hidden shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200/80 font-mono">
            {filteredMedicines.length} items
          </span>
        </div>

        <div className="hidden lg:flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600 bg-white px-3.5 py-2 rounded-lg border border-slate-200/80">
            <span>Showing</span>
            <span className="font-mono font-bold text-slate-900">
              {filteredMedicines.length}
            </span>
            <span>of</span>
            <span className="font-mono font-semibold text-slate-700">
              {medicines.length}
            </span>
            <span>products</span>
          </div>
        </div>
      </div>

      {/* MOBILE / TABLET STICKY FILTER TOOLBAR */}
      <div className="lg:hidden sticky top-16 sm:top-[70px] z-30 -mx-3.5 sm:-mx-6 px-3.5 sm:px-6 py-2.5 mb-5 bg-slate-50/95 backdrop-blur-md border-b border-slate-200/80 space-y-2.5">
        <button
          type="button"
          onClick={() => setIsMobileFilterOpen(true)}
          className={`w-full h-10 px-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-colors cursor-pointer ${
            activeFilterCount > 0
              ? "bg-medical-blue-50 border-medical-blue-300 text-medical-blue-800"
              : "bg-white border-slate-200/90 text-slate-800 hover:bg-slate-100/70"
          }`}
        >
          <SlidersHorizontal size={14} className="text-medical-blue-600 shrink-0" />
          <span>Filter Directory</span>
          {activeFilterCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-medical-blue-600 text-white font-mono text-[10px] leading-none">
              {activeFilterCount}
            </span>
          )}
        </button>

        {/* 1-Tap Quick Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5">
          <button
            type="button"
            onClick={() => setInStockOnly((prev) => !prev)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
              inStockOnly
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-slate-600 border-slate-200/90 hover:border-slate-300"
            }`}
          >
            In Stock
          </button>

          <button
            type="button"
            onClick={() => setOnDiscountOnly((prev) => !prev)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
              onDiscountOnly
                ? "bg-amber-500 text-white border-amber-500"
                : "bg-white text-slate-600 border-slate-200/90 hover:border-slate-300"
            }`}
          >
            On Discount
          </button>

          <button
            type="button"
            onClick={() => {
              const isPreset = minPrice === "" && maxPrice === "50";
              setMinPrice("");
              setMaxPrice(isPreset ? "" : "50");
            }}
            className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
              minPrice === "" && maxPrice === "50"
                ? "bg-medical-blue-600 text-white border-medical-blue-600"
                : "bg-white text-slate-600 border-slate-200/90 hover:border-slate-300"
            }`}
          >
            ≤ ৳50
          </button>

          {categoryOptions.slice(0, 5).map((cat) => {
            const isSelected = selectedCategories.includes(cat.name);
            return (
              <button
                key={`quick-${cat.name}`}
                type="button"
                onClick={() => toggleItem(setSelectedCategories, cat.name)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-medical-blue-600 text-white border-medical-blue-600"
                    : "bg-white text-slate-600 border-slate-200/90 hover:border-slate-300"
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2-COLUMN CATALOG LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-[276px_1fr] gap-6 xl:gap-7 items-start">
        {/* DESKTOP LEFT SIDEBAR: FILTER DIRECTORY */}
        <aside className="hidden lg:block lg:sticky lg:top-24 z-20">
          <FilterDirectory
            variant="sidebar"
            isFiltersOpen={isFiltersOpen}
            onToggleFiltersOpen={() => setIsFiltersOpen((prev) => !prev)}
            activeFilterCount={activeFilterCount}
            onResetAll={resetAllFilters}
            searchValue={localSearch}
            onSearchChange={setLocalSearch}
            inStockOnly={inStockOnly}
            onToggleInStock={() => setInStockOnly((prev) => !prev)}
            inStockCount={inStockCount}
            onDiscountOnly={onDiscountOnly}
            onToggleOnDiscount={() => setOnDiscountOnly((prev) => !prev)}
            discountCount={discountCount}
            minPrice={minPrice}
            maxPrice={maxPrice}
            onMinPriceChange={setMinPrice}
            onMaxPriceChange={setMaxPrice}
            onApplyPricePreset={(min, max) => {
              setMinPrice(min);
              setMaxPrice(max);
            }}
            categories={categoryOptions}
            selectedCategories={selectedCategories}
            onToggleCategory={(val) => toggleItem(setSelectedCategories, val)}
            onClearCategories={() => setSelectedCategories([])}
            companies={companyOptions}
            selectedCompanies={selectedCompanies}
            onToggleCompany={(val) => toggleItem(setSelectedCompanies, val)}
            onClearCompanies={() => setSelectedCompanies([])}
            generics={genericOptions}
            selectedGenerics={selectedGenerics}
            onToggleGeneric={(val) => toggleItem(setSelectedGenerics, val)}
            onClearGenerics={() => setSelectedGenerics([])}
          />
        </aside>

        {/* RIGHT SIDE: ACTIVE CHIPS & MEDICINE CARDS GRID */}
        <section className="min-w-0 space-y-4 sm:space-y-5">
          {activeFilterCount > 0 && (
            <div className="bg-white rounded-xl border border-slate-200/85 px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center gap-2 overflow-x-auto sm:flex-wrap scrollbar-none">
              <span className="shrink-0 text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-0.5">
                Active:
              </span>

              {localSearch.trim() && (
                <button
                  type="button"
                  onClick={() => setLocalSearch("")}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-medical-blue-50 text-medical-blue-700 border border-medical-blue-200 hover:bg-medical-blue-100 transition-colors cursor-pointer"
                >
                  <span>Search: {localSearch.trim()}</span>
                  <X size={12} />
                </button>
              )}

              {inStockOnly && (
                <button
                  type="button"
                  onClick={() => setInStockOnly(false)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  <span>In Stock</span>
                  <X size={12} />
                </button>
              )}

              {onDiscountOnly && (
                <button
                  type="button"
                  onClick={() => setOnDiscountOnly(false)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
                >
                  <span>On Discount</span>
                  <X size={12} />
                </button>
              )}

              {hasPriceFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setMinPrice("");
                    setMaxPrice("");
                  }}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  <span>
                    Price:{" "}
                    {minPrice !== "" && maxPrice !== ""
                      ? `৳${minPrice}–৳${maxPrice}`
                      : minPrice !== ""
                        ? `৳${minPrice}+`
                        : `≤ ৳${maxPrice}`}
                  </span>
                  <X size={12} />
                </button>
              )}

              {selectedCategories.map((cat) => (
                <button
                  key={`cat-${cat}`}
                  type="button"
                  onClick={() => toggleItem(setSelectedCategories, cat)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-medical-blue-50 text-medical-blue-700 border border-medical-blue-200 hover:bg-medical-blue-100 transition-colors cursor-pointer"
                >
                  <span>Form: {cat}</span>
                  <X size={12} />
                </button>
              ))}

              {selectedCompanies.map((comp) => (
                <button
                  key={`comp-${comp}`}
                  type="button"
                  onClick={() => toggleItem(setSelectedCompanies, comp)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-medical-blue-50 text-medical-blue-700 border border-medical-blue-200 hover:bg-medical-blue-100 transition-colors cursor-pointer"
                >
                  <span>{comp}</span>
                  <X size={12} />
                </button>
              ))}

              {selectedGenerics.map((gen) => (
                <button
                  key={`gen-${gen}`}
                  type="button"
                  onClick={() => toggleItem(setSelectedGenerics, gen)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 transition-colors cursor-pointer"
                >
                  <span>Generic: {gen}</span>
                  <X size={12} />
                </button>
              ))}

              <button
                type="button"
                onClick={resetAllFilters}
                className="shrink-0 ml-auto text-xs font-bold text-rose-600 hover:text-rose-700 px-2 py-1 cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}

          {medicinesLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-medical-blue-600 mb-3" />
              <p className="text-sm font-medium text-slate-600">
                Loading medicine directory...
              </p>
            </div>
          ) : filteredMedicines.length > 0 ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-5">
                {paginatedMedicines.map((med) => (
                  <MedicineCard
                    key={med.id}
                    medicine={med}
                    cart={cart}
                    wishlist={wishlist}
                    wishlistLoading={wishlistLoading}
                    selectedQuantity={selectedQuantities[med.id] || 1}
                    onIncreaseQuantity={() => {
                      const current = selectedQuantities[med.id] || 1;
                      const cartItem = cart?.find(
                        (item) => item?.id === med.id
                      );
                      const qtyInCart = cartItem ? cartItem.quantity || 0 : 0;
                      const remainingStock = (med.stock || 0) - qtyInCart;
                      if (current < remainingStock) {
                        setSelectedQuantities((prev) => ({
                          ...prev,
                          [med.id]: current + 1,
                        }));
                      }
                    }}
                    onDecreaseQuantity={() => {
                      const current = selectedQuantities[med.id] || 1;
                      if (current > 1) {
                        setSelectedQuantities((prev) => ({
                          ...prev,
                          [med.id]: current - 1,
                        }));
                      }
                    }}
                    onAddToCart={() => {
                      const qty = selectedQuantities[med.id] || 1;
                      addToCart(med, qty);
                      setSelectedQuantities((prev) => ({
                        ...prev,
                        [med.id]: 1,
                      }));
                    }}
                    onRequestRestock={() => handleRequestRestock(med.id)}
                    onViewProduct={(medicineToView) => setViewingMedicine(medicineToView)}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10">
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                    totalItems={filteredMedicines.length}
                    itemsPerPage={ITEMS_PER_PAGE}
                    itemName="medicines"
                  />
                </div>
              )}
            </>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200/85 p-12 text-center flex flex-col items-center justify-center">
              <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                <Package size={24} />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                No medicines match your filter criteria
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md">
                Try clearing or adjusting your active filters to browse all
                available medicines.
              </p>
              {activeFilterCount > 0 && (
                <button
                  onClick={resetAllFilters}
                  className="mt-4 px-4 py-2 rounded-lg bg-medical-blue-600 hover:bg-medical-blue-700 text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  Reset All Filters
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      {/* MOBILE / TABLET SLIDE-OVER FILTER DRAWER */}
      {isMobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex items-end sm:items-stretch sm:justify-start"
          role="dialog"
          aria-modal="true"
          aria-label="Filter Directory"
        >
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setIsMobileFilterOpen(false)}
          />

          <div className="relative z-10 w-full sm:w-[360px] bg-white rounded-t-2xl sm:rounded-none max-h-[88dvh] sm:max-h-none sm:h-full flex flex-col shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 sm:slide-in-from-left-4 duration-200">
            <div className="sm:hidden w-10 h-1 rounded-full bg-slate-200 mx-auto mt-2.5 shrink-0" />

            {/* Sticky Drawer Header */}
            <div className="shrink-0 px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-white">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <SlidersHorizontal size={16} className="text-medical-blue-600" />
                <span>Filter Directory</span>
                {activeFilterCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-medical-blue-600 text-white font-mono text-[10px] leading-none">
                    {activeFilterCount}
                  </span>
                )}
              </h3>

              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
                aria-label="Close filters"
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Drawer Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4">
              <FilterDirectory
                variant="drawer"
                isFiltersOpen={true}
                onToggleFiltersOpen={() => {}}
                activeFilterCount={activeFilterCount}
                onResetAll={resetAllFilters}
                searchValue={localSearch}
                onSearchChange={setLocalSearch}
                inStockOnly={inStockOnly}
                onToggleInStock={() => setInStockOnly((prev) => !prev)}
                inStockCount={inStockCount}
                onDiscountOnly={onDiscountOnly}
                onToggleOnDiscount={() => setOnDiscountOnly((prev) => !prev)}
                discountCount={discountCount}
                minPrice={minPrice}
                maxPrice={maxPrice}
                onMinPriceChange={setMinPrice}
                onMaxPriceChange={setMaxPrice}
                onApplyPricePreset={(min, max) => {
                  setMinPrice(min);
                  setMaxPrice(max);
                }}
                categories={categoryOptions}
                selectedCategories={selectedCategories}
                onToggleCategory={(val) => toggleItem(setSelectedCategories, val)}
                onClearCategories={() => setSelectedCategories([])}
                companies={companyOptions}
                selectedCompanies={selectedCompanies}
                onToggleCompany={(val) => toggleItem(setSelectedCompanies, val)}
                onClearCompanies={() => setSelectedCompanies([])}
                generics={genericOptions}
                selectedGenerics={selectedGenerics}
                onToggleGeneric={(val) => toggleItem(setSelectedGenerics, val)}
                onClearGenerics={() => setSelectedGenerics([])}
              />
            </div>

            {/* Sticky Drawer Footer */}
            <div className="shrink-0 p-4 border-t border-slate-100 bg-white flex items-center gap-3">
              <button
                type="button"
                disabled={activeFilterCount === 0}
                onClick={resetAllFilters}
                className="flex-none px-4 h-11 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
                className="flex-1 h-11 rounded-xl bg-medical-blue-600 hover:bg-medical-blue-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
              >
                Show {filteredMedicines.length} Medicines
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCT DETAILS & ALTERNATIVE MEDICINES MODAL */}
      <ProductDetailModal
        isOpen={Boolean(viewingMedicine)}
        onClose={() => setViewingMedicine(null)}
        medicine={viewingMedicine}
        allMedicines={medicines}
        cart={cart}
        wishlist={wishlist}
        wishlistLoading={wishlistLoading}
        onAddToCart={(med, qty) => {
          addToCart(med, qty);
          setSelectedQuantities((prev) => ({ ...prev, [med.id]: 1 }));
        }}
        onRequestRestock={handleRequestRestock}
        onSelectMedicine={(med) => setViewingMedicine(med)}
      />
    </div>
  );
}

export default function ShopClient() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center py-24 text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-medical-blue-600 mb-3" />
          <p className="text-sm font-medium text-slate-600">Loading shop...</p>
        </div>
      }
    >
      <ShopContent />
    </Suspense>
  );
}
