"use client";

import { useState, useMemo } from "react";
import {
  SlidersHorizontal,
  ChevronDown,
  Package,
  Building2,
  FlaskConical,
  Search,
  X,
  Check,
  Tag,
  Banknote,
  RotateCcw,
} from "lucide-react";

const PRICE_PRESETS = [
  { label: "≤ ৳50", min: "", max: "50" },
  { label: "৳50–৳200", min: "50", max: "200" },
  { label: "৳200–৳500", min: "200", max: "500" },
  { label: "৳500+", min: "500", max: "" },
];

function CheckboxFacetSection({
  title,
  icon: Icon,
  items,
  selectedItems,
  onToggleItem,
  onClearSection,
  defaultOpen = true,
  searchPlaceholder = "Filter options...",
  initialVisibleCount = 6,
  isDrawer = false,
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? items.filter((item) => item.name.toLowerCase().includes(q))
      : items;

    return [...list].sort((a, b) => {
      const aSelected = selectedItems.includes(a.name) ? 1 : 0;
      const bSelected = selectedItems.includes(b.name) ? 1 : 0;
      if (aSelected !== bSelected) return bSelected - aSelected;
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name);
    });
  }, [items, query, selectedItems]);

  const isSearching = query.trim().length > 0;
  const canCollapse = !isSearching && filteredItems.length > initialVisibleCount;
  const visibleItems =
    canCollapse && !showAll
      ? filteredItems.slice(0, initialVisibleCount)
      : filteredItems;

  return (
    <div className="pt-4 border-t border-slate-100 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-slate-800 uppercase tracking-wider cursor-pointer transition-colors min-h-[28px]"
        >
          <Icon size={12} className="text-slate-400" />
          <span>{title}</span>
          {selectedItems.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-medical-blue-50 text-medical-blue-700 border border-medical-blue-200/70 font-mono text-[10px] leading-none">
              {selectedItems.length}
            </span>
          )}
        </button>

        <div className="flex items-center gap-2">
          {selectedItems.length > 0 && (
            <button
              type="button"
              onClick={onClearSection}
              className="text-[11px] font-semibold text-medical-blue-600 hover:text-medical-blue-800 cursor-pointer px-1"
            >
              All
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label={`Toggle ${title}`}
            className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 transition-transform duration-200"
          >
            <ChevronDown
              size={15}
              className={`transition-transform duration-200 ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="space-y-2">
          {items.length > 5 && (
            <div className="relative">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className={`w-full pl-8 pr-8 bg-slate-50 border border-slate-200/80 rounded-lg text-slate-700 placeholder:text-slate-400 focus:bg-white focus:border-medical-blue-500 outline-none transition-colors ${
                  isDrawer ? "min-h-[38px] text-[13px] py-2" : "text-xs py-1.5"
                }`}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear filter search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          )}

          <div
            className={`flex flex-col gap-1 pr-0.5 ${
              isDrawer ? "max-h-64" : "max-h-52"
            } overflow-y-auto scrollbar-none`}
          >
            {visibleItems.length > 0 ? (
              visibleItems.map((item) => {
                const isChecked = selectedItems.includes(item.name);
                const isDisabled = !isChecked && item.count === 0;
                return (
                  <button
                    key={item.name}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => onToggleItem(item.name)}
                    className={`w-full px-2.5 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      isDrawer ? "py-2.5 min-h-[40px] text-[13px]" : "py-2 min-h-[36px] text-xs"
                    } ${
                      isChecked
                        ? "bg-medical-blue-50 text-medical-blue-800 font-semibold border border-medical-blue-200/80"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent font-medium"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors ${
                          isChecked
                            ? "bg-medical-blue-600 border-medical-blue-600 text-white"
                            : "bg-white border-slate-300"
                        }`}
                      >
                        {isChecked && <Check size={11} strokeWidth={3} />}
                      </span>
                      <span className="truncate text-left">{item.name}</span>
                    </span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                        isChecked
                          ? "bg-medical-blue-100 text-medical-blue-800"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {item.count}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="text-xs text-slate-400 py-2 px-1">
                No matching options
              </p>
            )}
          </div>

          {canCollapse && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="text-xs font-semibold text-medical-blue-600 hover:text-medical-blue-800 px-1 pt-0.5 cursor-pointer"
            >
              {showAll ? "Show less" : `Show all (${filteredItems.length})`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function FilterDirectory({
  variant = "sidebar",
  isFiltersOpen,
  onToggleFiltersOpen,
  activeFilterCount,
  onResetAll,
  searchValue,
  onSearchChange,
  inStockOnly,
  onToggleInStock,
  inStockCount,
  onDiscountOnly,
  onToggleOnDiscount,
  discountCount,
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
  onApplyPricePreset,
  categories,
  selectedCategories,
  onToggleCategory,
  onClearCategories,
  companies,
  selectedCompanies,
  onToggleCompany,
  onClearCompanies,
  generics,
  selectedGenerics,
  onToggleGeneric,
  onClearGenerics,
}) {
  const [isPriceOpen, setIsPriceOpen] = useState(true);
  const isDrawer = variant === "drawer";

  const filterBody = (
    <>
      {/* Instant Keyword Filter */}
      <div className="relative">
        <Search
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
        />
        <input
          type="text"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search brand or generic..."
          className={`w-full pl-8 pr-8 font-medium bg-slate-50 border border-slate-200/90 rounded-lg text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-medical-blue-500 focus:ring-2 focus:ring-medical-blue-500/15 outline-none transition-all ${
            isDrawer ? "min-h-[40px] py-2 text-[13px]" : "min-h-[36px] py-2 text-xs"
          }`}
        />
        {searchValue && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer p-0.5"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Quick Toggles */}
      <div className="space-y-2 pt-1">
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
          Quick Filters
        </span>

        <button
          type="button"
          onClick={onToggleInStock}
          aria-pressed={inStockOnly}
          className={`w-full px-3 rounded-lg border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
            isDrawer ? "py-2.5 min-h-[42px] text-[13px]" : "py-2 min-h-[36px] text-xs"
          } ${
            inStockOnly
              ? "bg-emerald-50/70 border-emerald-200 text-emerald-900 font-semibold"
              : "bg-slate-50/60 border-slate-200/70 text-slate-700 hover:bg-slate-100/70 font-medium"
          }`}
        >
          <span className="flex items-center gap-2.5">
            <span
              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                inStockOnly
                  ? "bg-emerald-600 justify-end"
                  : "bg-slate-300 justify-start"
              }`}
            >
              <span className="w-3.5 h-3.5 rounded-full bg-white shadow-2xs" />
            </span>
            <span>In Stock Only</span>
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/90 text-slate-600 border border-slate-200/70">
            {inStockCount}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleOnDiscount}
          aria-pressed={onDiscountOnly}
          className={`w-full px-3 rounded-lg border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
            isDrawer ? "py-2.5 min-h-[42px] text-[13px]" : "py-2 min-h-[36px] text-xs"
          } ${
            onDiscountOnly
              ? "bg-amber-50/80 border-amber-200 text-amber-900 font-semibold"
              : "bg-slate-50/60 border-slate-200/70 text-slate-700 hover:bg-slate-100/70 font-medium"
          }`}
        >
          <span className="flex items-center gap-2.5">
            <span
              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                onDiscountOnly
                  ? "bg-amber-500 justify-end"
                  : "bg-slate-300 justify-start"
              }`}
            >
              <span className="w-3.5 h-3.5 rounded-full bg-white shadow-2xs" />
            </span>
            <span className="flex items-center gap-1">
              <Tag
                size={12}
                className={onDiscountOnly ? "text-amber-600" : "text-slate-400"}
              />
              <span>On Discount</span>
            </span>
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/90 text-slate-600 border border-slate-200/70">
            {discountCount}
          </span>
        </button>
      </div>

      {/* Price Range Accordion */}
      <div className="pt-4 border-t border-slate-100 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsPriceOpen((prev) => !prev)}
            className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-slate-800 uppercase tracking-wider cursor-pointer transition-colors min-h-[28px]"
          >
            <Banknote size={12} className="text-slate-400" />
            <span>Price Range (৳)</span>
          </button>

          <div className="flex items-center gap-2">
            {(minPrice !== "" || maxPrice !== "") && (
              <button
                type="button"
                onClick={() => onApplyPricePreset("", "")}
                className="text-[11px] font-semibold text-medical-blue-600 hover:text-medical-blue-800 cursor-pointer px-1"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsPriceOpen((prev) => !prev)}
              aria-label="Toggle Price Range"
              className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
            >
              <ChevronDown
                size={15}
                className={`transition-transform duration-200 ${
                  isPriceOpen ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>
        </div>

        {isPriceOpen && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-semibold text-slate-400 block mb-1">
                  Min (৳)
                </label>
                <input
                  type="number"
                  min="0"
                  value={minPrice}
                  onChange={(e) => onMinPriceChange(e.target.value)}
                  placeholder="0"
                  className={`w-full px-2.5 font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-medical-blue-500 outline-none ${
                    isDrawer ? "min-h-[38px] py-2 text-[13px]" : "py-1.5 text-xs"
                  }`}
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-400 block mb-1">
                  Max (৳)
                </label>
                <input
                  type="number"
                  min="0"
                  value={maxPrice}
                  onChange={(e) => onMaxPriceChange(e.target.value)}
                  placeholder="Any"
                  className={`w-full px-2.5 font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:border-medical-blue-500 outline-none ${
                    isDrawer ? "min-h-[38px] py-2 text-[13px]" : "py-1.5 text-xs"
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {PRICE_PRESETS.map((preset) => {
                const isActivePreset =
                  minPrice === preset.min && maxPrice === preset.max;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      onApplyPricePreset(
                        isActivePreset ? "" : preset.min,
                        isActivePreset ? "" : preset.max
                      )
                    }
                    className={`px-2 rounded-lg font-semibold border transition-colors cursor-pointer ${
                      isDrawer ? "py-2 min-h-[36px] text-xs" : "py-1.5 min-h-[32px] text-[11px]"
                    } ${
                      isActivePreset
                        ? "bg-medical-blue-600 text-white border-medical-blue-600"
                        : "bg-slate-50 text-slate-600 border-slate-200/80 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Dosage Form Multi-Select */}
      <CheckboxFacetSection
        title="Dosage Form"
        icon={Package}
        items={categories}
        selectedItems={selectedCategories}
        onToggleItem={onToggleCategory}
        onClearSection={onClearCategories}
        defaultOpen={true}
        searchPlaceholder="Filter dosage forms..."
        isDrawer={isDrawer}
      />

      {/* Manufacturer Multi-Select */}
      <CheckboxFacetSection
        title="Manufacturer"
        icon={Building2}
        items={companies}
        selectedItems={selectedCompanies}
        onToggleItem={onToggleCompany}
        onClearSection={onClearCompanies}
        defaultOpen={true}
        searchPlaceholder="Filter manufacturers..."
        isDrawer={isDrawer}
      />

      {/* Generic Name Multi-Select */}
      {generics.length > 0 && (
        <CheckboxFacetSection
          title="Generic Name"
          icon={FlaskConical}
          items={generics}
          selectedItems={selectedGenerics}
          onToggleItem={onToggleGeneric}
          onClearSection={onClearGenerics}
          defaultOpen={false}
          searchPlaceholder="Search generic..."
          isDrawer={isDrawer}
        />
      )}
    </>
  );

  if (isDrawer) {
    return <div className="space-y-4">{filterBody}</div>;
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200/85 shadow-2xs flex flex-col max-h-[calc(100vh-7.5rem)] overflow-hidden">
      {/* Pinned Desktop Sidebar Header */}
      <div
        className={`shrink-0 px-4 py-3.5 flex items-center justify-between cursor-pointer transition-all ${
          isFiltersOpen ? "border-b border-slate-100" : ""
        }`}
        onClick={onToggleFiltersOpen}
      >
        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <SlidersHorizontal size={16} className="text-medical-blue-600" />
          <span>Filter Directory</span>
          {activeFilterCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-medical-blue-600 text-white font-mono text-[10px] leading-none">
              {activeFilterCount}
            </span>
          )}
        </h3>

        <div className="flex items-center gap-2.5">
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onResetAll();
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-medical-blue-600 hover:text-medical-blue-800 transition-colors cursor-pointer"
            >
              <RotateCcw size={11} />
              <span>Reset</span>
            </button>
          )}
          <div
            className={`text-slate-400 transition-transform duration-200 ${
              isFiltersOpen ? "rotate-180" : ""
            }`}
          >
            <ChevronDown size={18} />
          </div>
        </div>
      </div>

      {/* Scrollable Filter Body */}
      {isFiltersOpen && (
        <div className="flex-1 overflow-y-auto scrollbar-none p-4 space-y-4">
          {filterBody}
        </div>
      )}
    </div>
  );
}
