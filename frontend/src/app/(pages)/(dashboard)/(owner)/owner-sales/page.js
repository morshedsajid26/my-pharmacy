'use client';

import { useState, useMemo, useCallback, useEffect } from "react";
import { Search, ShoppingCart, Trash2, Plus, Minus, User, Printer, Save, Loader2, ChevronLeft, ChevronRight, Eye, PlusCircle, AlertCircle, RotateCcw } from "lucide-react";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Table } from "@/components/Table";
import { Modal } from "@/components/Modal";
import InputField from "@/components/InputField";
import Dropdown from "@/components/Dropdown";
import { useSales } from "@/hooks/owner/useSales";
import { useAuth } from "@/context/AuthContext";
import { useMedicines } from "@/hooks/owner/useMedicines";
import { useCustomers } from "@/hooks/owner/useCustomers";
import toast from "react-hot-toast";
import { PrintInvoice, getSaleDiscountInfo, formatDiscountPercent } from "@/components/PrintInvoice";

export default function SalesPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const { medicines, isLoading: isMedLoading } = useMedicines({ search: searchTerm });
  const { sales, recordSale, isRecording, returnSale, isReturning, isLoading: isSalesLoading } = useSales();
  const { customers, addCustomer, isAdding } = useCustomers();
  
  const [basket, setBasket] = useState([]);
  const [discountType, setDiscountType] = useState("percent"); // "percent" or "flat"
  const [discountValue, setDiscountValue] = useState(0);
  const [roundOffValue, setRoundOffValue] = useState("");
  const [currentPage, setCurrentPage] = useState(0);
  const [completedSale, setCompletedSale] = useState(null);
  const [completedCustomerName, setCompletedCustomerName] = useState("");
  const [completedCustomerPhone, setCompletedCustomerPhone] = useState("");
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [viewingSale, setViewingSale] = useState(null);
  const [isViewSaleModalOpen, setIsViewSaleModalOpen] = useState(false);
  const [confirmReturnSale, setConfirmReturnSale] = useState(null);
  const [returnQuantities, setReturnQuantities] = useState({});
  const [refundAmountInput, setRefundAmountInput] = useState("0");
  const [isRefundManuallyEdited, setIsRefundManuallyEdited] = useState(false);
  
  // Customers & Dues states
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedCustomerOption, setSelectedCustomerOption] = useState("Walking Customer");
  const [walkingCustomerName, setWalkingCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paidAmountInput, setPaidAmountInput] = useState("");
  const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState(false);
  const [newCustomerForm, setNewCustomerForm] = useState({ name: "", phone: "", email: "", status: "Regular" });

  const itemsPerPage = 9;

  const calculateSuggestedRefund = useCallback((sale, qtyMap) => {
    if (!sale) return 0;
    const rawSubtotal = (sale.items || []).reduce((sum, item) => {
      const qty = qtyMap[item.id] || 0;
      return sum + qty * (item.unitPrice || 0);
    }, 0);
    const maxRefund = Number((sale.totalAmount || 0).toFixed(2));
    return Math.min(maxRefund, Number(rawSubtotal.toFixed(2)));
  }, []);

  const openReturnModal = useCallback((sale) => {
    if (!sale) return;
    const initialQty = {};
    (sale.items || []).forEach((item) => {
      initialQty[item.id] = 0;
    });
    setConfirmReturnSale(sale);
    setReturnQuantities(initialQty);
    setRefundAmountInput("0");
    setIsRefundManuallyEdited(false);
  }, []);

  const updateReturnQuantity = useCallback(
    (itemId, nextQty, maxQty) => {
      const clamped = Math.max(0, Math.min(maxQty, Number(nextQty) || 0));
      setReturnQuantities((prev) => {
        const nextMap = { ...prev, [itemId]: clamped };
        if (!isRefundManuallyEdited) {
          setRefundAmountInput(String(calculateSuggestedRefund(confirmReturnSale, nextMap)));
        }
        return nextMap;
      });
    },
    [calculateSuggestedRefund, confirmReturnSale, isRefundManuallyEdited]
  );

  const setAllReturnQuantities = useCallback(
    (fillAll) => {
      if (!confirmReturnSale) return;
      const nextMap = {};
      (confirmReturnSale.items || []).forEach((item) => {
        nextMap[item.id] = fillAll ? item.quantity : 0;
      });
      setReturnQuantities(nextMap);
      setIsRefundManuallyEdited(false);
      setRefundAmountInput(String(calculateSuggestedRefund(confirmReturnSale, nextMap)));
    },
    [calculateSuggestedRefund, confirmReturnSale]
  );

  const returnSummary = useMemo(() => {
    if (!confirmReturnSale) {
      return {
        returnedUnits: 0,
        totalSoldUnits: 0,
        suggestedRefund: 0,
        maxRefund: 0,
        parsedRefund: 0,
        isRefundValid: false,
        dueReduction: 0,
        cashRefund: 0,
        isFullReturn: false,
      };
    }
    let returnedUnits = 0;
    let totalSoldUnits = 0;
    (confirmReturnSale.items || []).forEach((item) => {
      totalSoldUnits += item.quantity || 0;
      returnedUnits += returnQuantities[item.id] || 0;
    });
    const maxRefund = Number((confirmReturnSale.totalAmount || 0).toFixed(2));
    const suggestedRefund = calculateSuggestedRefund(confirmReturnSale, returnQuantities);
    const parsedRefund = refundAmountInput === "" ? NaN : Number(refundAmountInput);
    const isRefundValid =
      returnedUnits > 0 &&
      Number.isFinite(parsedRefund) &&
      parsedRefund >= 0 &&
      parsedRefund <= maxRefund;
    const boundedRefund = Number.isFinite(parsedRefund)
      ? Math.max(0, Math.min(maxRefund, Number(parsedRefund.toFixed(2))))
      : 0;
    const dueReduction = Number(Math.min(confirmReturnSale.dueAmount || 0, boundedRefund).toFixed(2));
    const cashRefund = Number(Math.max(0, boundedRefund - dueReduction).toFixed(2));

    return {
      returnedUnits,
      totalSoldUnits,
      suggestedRefund,
      maxRefund,
      parsedRefund: boundedRefund,
      isRefundValid,
      dueReduction,
      cashRefund,
      isFullReturn: totalSoldUnits > 0 && returnedUnits >= totalSoldUnits,
    };
  }, [calculateSuggestedRefund, confirmReturnSale, refundAmountInput, returnQuantities]);

  const addToBasket = useCallback((medicine) => {
    const activeBatches = Array.isArray(medicine.batches) ? medicine.batches : [];
    const defaultBatch = activeBatches[0] || null;
    const maxStock = defaultBatch ? (defaultBatch.quantity || 0) : (medicine.stock || 0);

    const existing = basket.find(item => item.id === medicine.id);
    if (existing) {
      const existingLimit = existing.batchMaxStock ?? maxStock;
      if (existing.quantity < existingLimit) {
        setBasket(basket.map(item => 
          item.id === medicine.id ? { ...item, quantity: item.quantity + 1 } : item
        ));
      } else {
        toast.error("Not enough stock in selected batch!");
      }
    } else {
      if (maxStock <= 0) {
        toast.error("No non-expired stock available!");
        return;
      }
      setBasket([
        ...basket,
        {
          ...medicine,
          quantity: 1,
          batches: activeBatches,
          batchId: defaultBatch?.id || null,
          batchMaxStock: maxStock,
          sellingPrice: defaultBatch ? Number(defaultBatch.sellingPrice) : Number(medicine.sellingPrice || 0),
        },
      ]);
    }
  }, [basket]);

  const selectItemBatch = useCallback((medicineId, batch) => {
    setBasket((prev) =>
      prev.map((item) => {
        if (item.id !== medicineId) return item;
        const maxQty = Number(batch.quantity || 0);
        return {
          ...item,
          batchId: batch.id,
          batchMaxStock: maxQty,
          sellingPrice: Number(batch.sellingPrice || item.sellingPrice || 0),
          quantity: Math.max(1, Math.min(item.quantity, maxQty || 1)),
        };
      })
    );
  }, []);

  const removeFromBasket = useCallback((id) => {
    setBasket(basket.filter(item => item.id !== id));
  }, [basket]);

  const updateQuantity = useCallback((id, delta) => {
    setBasket(basket.map(item => {
      if (item.id === id) {
        const newQty = item.quantity + delta;
        const med = (medicines || []).find(m => m.id === id);
        const maxAllowed = item.batchId
          ? (item.batchMaxStock ?? 0)
          : (med?.stock || 0);
        if (newQty > 0 && newQty <= maxAllowed) {
          return { ...item, quantity: newQty };
        } else if (newQty > maxAllowed) {
          toast.error("Stock limit reached!");
        }
        return item;
      }
      return item;
    }));
  }, [basket, medicines]);

  const totals = useMemo(() => {
    const subtotal = basket.reduce((acc, item) => acc + (item.sellingPrice * item.quantity), 0);
    const discountAmount = discountType === "percent" 
      ? subtotal * (discountValue / 100) 
      : discountValue;
    const totalAfterDiscount = Math.max(0, subtotal - discountAmount);
    const roundOff = parseFloat(roundOffValue) || 0;
    const total = Math.max(0, totalAfterDiscount - roundOff);
    const discountPercent = subtotal > 0 && discountAmount > 0
      ? Number(((discountAmount / subtotal) * 100).toFixed(2))
      : 0;
    return { subtotal, discountType, discountValue, discountAmount, discountPercent, roundOff, total };
  }, [basket, discountType, discountValue, roundOffValue]);

  const actualPaidAmount = paidAmountInput === "" ? totals.total : parseFloat(paidAmountInput);
  const actualDueAmount = Math.max(0, totals.total - actualPaidAmount);

  const dropdownOptions = useMemo(() => {
    return ["Walking Customer", ...customers.map(c => `${c.name} (${c.status})`)];
  }, [customers]);

  const handlePay = useCallback(async () => {
    if (basket.length === 0) {
      toast.error("Basket is empty!");
      return;
    }

    if (actualDueAmount > 0 && !selectedCustomerId) {
      toast.error("Please select a registered customer to record due balance!");
      return;
    }
    
    try {
      const activeCustomer = customers.find(c => c.id === selectedCustomerId);
      const payload = {
        items: basket.map(item => ({
          medicineId: item.id,
          quantity: item.quantity,
          ...(item.batchId ? { batchId: item.batchId } : {}),
        })),
        totalAmount: totals.total,
        paidAmount: actualPaidAmount,
        dueAmount: actualDueAmount,
        customerId: selectedCustomerId || undefined,
        walkingCustomerName: selectedCustomerId ? undefined : (walkingCustomerName || undefined)
      };
      
      const response = await recordSale(payload);
      if (response) {
        setCompletedSale({
          ...response,
          discountMeta: {
            discountType: totals.discountType,
            discountValue: totals.discountValue,
            discountAmount: totals.discountAmount,
            roundOff: totals.roundOff,
          },
        });
        setCompletedCustomerName(activeCustomer ? activeCustomer.name : (walkingCustomerName || "Walking Customer"));
        setCompletedCustomerPhone(activeCustomer ? activeCustomer.phone : (customerPhone || "N/A"));
        setIsPrintModalOpen(true);
        setBasket([]);
        setSelectedCustomerId("");
        setSelectedCustomerOption("Walking Customer");
        setCustomerPhone("");
        setWalkingCustomerName("");
        setPaidAmountInput("");
        setDiscountValue(0);
        setRoundOffValue("");
        setDiscountType("percent");
      }
    } catch (err) {
      // Error handled in hook
    }
  }, [basket, totals, actualPaidAmount, actualDueAmount, selectedCustomerId, walkingCustomerName, customers, recordSale, customerPhone]);

  const handlePrintExistingSale = (sale) => {
    setCompletedSale(sale);
    setCompletedCustomerName(sale.customer?.name || sale.walkingCustomerName || "Walking Customer");
    setCompletedCustomerPhone(sale.customer?.phone || "N/A");
    setTimeout(() => {
      window.print();
    }, 100);
  };

  const paginatedMedicines = useMemo(() => {
    const start = currentPage * itemsPerPage;
    return (medicines || []).slice(start, start + itemsPerPage);
  }, [medicines, currentPage]);

  const totalPages = Math.ceil((medicines || []).length / itemsPerPage);

  const handleCreateCustomerInline = async () => {
    if (!newCustomerForm.name || !newCustomerForm.phone) {
      toast.error("Name and Phone are required!");
      return;
    }
    try {
      const customer = await addCustomer(newCustomerForm);
      if (customer) {
        setSelectedCustomerId(customer.id);
        setSelectedCustomerOption(`${customer.name} (${customer.status})`);
        setCustomerPhone(customer.phone);
        setIsNewCustomerModalOpen(false);
        setNewCustomerForm({ name: "", phone: "", email: "", status: "Regular" });
      }
    } catch (error) {
      // Error handled in hook
    }
  };

  const { user } = useAuth();
  const isStaff = String(user?.role || "").toLowerCase() === "staff";

  const saleColumns = useMemo(() => [
    { key: "invoiceNo", Title: "Invoice No", width: "15%", render: (row) => <span className="font-mono font-bold text-slate-800">#{row.invoiceNo}</span> },
    { key: "createdAt", Title: "Date", width: "11%", render: (row) => new Date(row.createdAt).toLocaleDateString() },
    { key: "customer", Title: "Customer", width: isStaff ? "31%" : "19%", render: (row) => <span className="font-semibold text-slate-700">{row.customer?.name || row.walkingCustomerName || "Walking Customer"}</span> },
    ...(!isStaff
      ? [
          {
            key: "soldBy",
            Title: "Sold By",
            width: "13%",
            sortable: false,
            render: (row) =>
              row.isOnline ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                  {row.staff?.name ? `Online (${row.staff.name})` : "Online"}
                </span>
              ) : row.staff?.name ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                  {row.staff.name}
                </span>
              ) : (
                <span className="text-xs text-slate-400">Owner</span>
              ),
          },
        ]
      : []),
    {
      key: "discount",
      Title: "Discount",
      width: "11%",
      sortable: false,
      render: (row) => {
        const { discountAmount, discountPercent } = getSaleDiscountInfo(row);
        if (discountAmount <= 0) {
          return <span className="text-xs text-slate-400">0%</span>;
        }
        return (
          <div className="flex flex-col items-start">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
              {formatDiscountPercent(discountPercent)}%
            </span>
            <span className="text-[10px] text-rose-600 font-semibold mt-0.5">
              -৳{discountAmount.toFixed(2)}
            </span>
          </div>
        );
      },
    },
    { key: "totalAmount", Title: "Total", width: "12%", render: (row) => <span className="font-black text-slate-900">৳{row.totalAmount?.toFixed(2)}</span> },
    { 
      key: "paymentStatus", 
      Title: "Status", 
      width: "11%",
      render: (row) => (
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
          row.dueAmount > 0 
            ? "bg-rose-50 text-rose-600 border border-rose-100" 
            : "bg-emerald-50 text-emerald-600 border border-emerald-100"
        }`}>
          {row.dueAmount > 0 ? `৳${row.dueAmount.toFixed(2)} Due` : "Paid"}
        </span>
      )
    },
    { 
      key: "actions", 
      Title: "Action", 
      width: "8%",
      sortable: false, 
      render: (row) => (
        <div className="flex items-center justify-center gap-2">
          <button 
            onClick={() => {
              setViewingSale(row);
              setIsViewSaleModalOpen(true);
            }}
            className="p-1.5 text-slate-400 hover:text-medical-blue-600 hover:bg-medical-blue-50 rounded-lg transition-colors"
            title="View Details"
          >
            <Eye size={18} />
          </button>
        </div>
      )
    }
  ], [isStaff]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sales (POS)</h1>
          <p className="text-slate-500 text-sm mt-1">Create new invoices and manage retail sales & credits</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start">
        {/* Left Column: Medicine Selection */}
        <div className="xl:col-span-2 space-y-6">
          <Card className="p-2 sticky top-20 z-10 shadow-lg shadow-slate-200/50">
            <InputField 
              placeholder="Search medicines by name..."
              icon={<Search size={18} />}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(0);
              }}
            />
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 min-h-[480px]">
            {isMedLoading ? (
              <div className="col-span-full flex flex-col items-center justify-center gap-3 text-slate-400">
                <Loader2 className="w-10 h-10 animate-spin text-medical-blue-600" />
                <p className="font-medium">Searching medicines...</p>
              </div>
            ) : (medicines || []).length === 0 ? (
              <div className="col-span-full flex flex-col items-center justify-center text-slate-400 py-10 italic">
                <Search size={48} className="mb-4 opacity-10" />
                <p>No medicines found</p>
              </div>
            ) : paginatedMedicines.map((med) => (
              <button 
                key={med.id}
                onClick={() => addToBasket(med)}
                disabled={med.stock === 0}
                className="p-4 bg-white border border-slate-100 rounded-2xl text-left hover:border-medical-blue-500 hover:shadow-xl hover:shadow-medical-blue-900/5 transition-all group active:scale-95 flex flex-col justify-between h-[150px] disabled:opacity-40 disabled:pointer-events-none"
              >
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-2 py-1 bg-slate-50 rounded-lg group-hover:bg-medical-blue-50 group-hover:text-medical-blue-600 transition-colors">
                      {med.category}
                    </span>
                    <span className="text-sm font-black text-medical-blue-600">
                      {(() => {
                        const prices = Array.from(
                          new Set((med.batches || []).map((b) => Number(b.sellingPrice || 0)).filter((p) => p > 0))
                        ).sort((a, b) => a - b);
                        if (prices.length > 1) {
                          return `৳${prices[0].toFixed(0)}–৳${prices[prices.length - 1].toFixed(0)}`;
                        }
                        return `৳${med.sellingPrice?.toFixed(2)}`;
                      })()}
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-900 line-clamp-1">{med.name}</h4>
                  {med.genericName && (
                    <p className="text-[10px] font-medium text-slate-500 mt-1 line-clamp-1">{med.genericName}</p>
                  )}
                </div>
                <div className="flex items-center justify-between mt-auto">
                  <span className="text-xs text-slate-400 font-medium">Stock: <span className={med.stock <= 10 ? "text-amber-600 font-bold" : "text-slate-600"}>{med.stock}</span></span>
                  <div className="p-1.5 rounded-lg bg-medical-blue-50 text-medical-blue-600 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Plus size={16} />
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 py-4">
              <button 
                disabled={currentPage === 0}
                onClick={() => setCurrentPage(p => p - 1)}
                className="p-2 rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-medical-blue-600 hover:border-medical-blue-200 disabled:opacity-20 transition-all shadow-sm"
              >
                <ChevronLeft size={20} />
              </button>
              <div className="flex items-center gap-2">
                {[...Array(totalPages)].map((_, i) => (
                  <button 
                    key={i}
                    onClick={() => {
                      setCurrentPage(i);
                    }}
                    className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${
                      currentPage === i 
                        ? "bg-medical-blue-600 text-white shadow-md shadow-medical-blue-600/20" 
                        : "text-slate-400 hover:text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <button 
                disabled={currentPage === totalPages - 1}
                onClick={() => setCurrentPage(p => p + 1)}
                className="p-2 rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-medical-blue-600 hover:border-medical-blue-200 disabled:opacity-20 transition-all shadow-sm"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          )}

          <Card title="Recent POS Transactions" className="overflow-hidden">
             <Table 
               TableHeads={saleColumns} 
               TableRows={sales || []} 
               isLoading={isSalesLoading} 
             />
          </Card>
        </div>

        {/* Right Column: Basket & Summary */}
        <div className="space-y-6 lg:sticky lg:top-20">
          <div className="flex flex-col h-[calc(100vh-165px)] bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-medical-blue-50 rounded-lg">
                     <ShoppingCart size={20} className="text-medical-blue-600" />
                  </div>
                  <h3 className="font-bold text-slate-900">Current Basket</h3>
                </div>
                <span className="text-xs font-bold px-3 py-1 bg-slate-100 rounded-full text-slate-600">{basket.length} items</span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
              {basket.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center opacity-30 text-center italic">
                   <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
                      <ShoppingCart size={32} />
                   </div>
                   <p className="text-sm">Basket is empty</p>
                </div>
              ) : (
                basket.map((item) => {
                  const itemTotal = (Number(item?.sellingPrice) || 0) * (Number(item?.quantity) || 0);
                  const hasMultipleBatches = Array.isArray(item.batches) && item.batches.length > 1;

                  return (
                    <div key={item.id} className="p-3 rounded-xl bg-slate-50/50 border border-slate-100 group animate-in slide-in-from-right-2 duration-200 space-y-2">
                      <div className="flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline gap-1.5 flex-wrap">
                            <h4 className="text-sm font-bold text-slate-900 truncate">{item.name}</h4>
                            <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">
                              {item.category}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                            <span className="text-xs font-medium text-slate-500">
                              ৳{(Number(item?.sellingPrice) || 0).toFixed(2)} / unit
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="text-xs font-black text-medical-blue-600 bg-medical-blue-50/80 px-2 py-0.5 rounded-md border border-medical-blue-100">
                              Total: ৳{Number.isInteger(itemTotal) ? itemTotal : itemTotal.toFixed(2)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 bg-white rounded-lg border border-slate-200 p-1">
                           <button onClick={() => updateQuantity(item.id, -1)} className="p-1 hover:bg-slate-100 rounded transition-colors cursor-pointer"><Minus size={14} /></button>
                           <span className="text-sm font-bold min-w-[20px] text-center">{item.quantity}</span>
                           <button onClick={() => updateQuantity(item.id, 1)} className="p-1 hover:bg-slate-100 rounded transition-colors cursor-pointer"><Plus size={14} /></button>
                        </div>
                        <button onClick={() => removeFromBasket(item.id)} className="p-2 text-slate-300 hover:text-red-500 transition-colors cursor-pointer">
                          <Trash2 size={16} />
                        </button>
                      </div>

                      {hasMultipleBatches && (
                        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200/60">
                          {item.batches.map((batch) => {
                            const isSelected = item.batchId === batch.id;
                            const expLabel = batch.expiryDate
                              ? new Date(batch.expiryDate).toLocaleDateString("en-GB", { month: "short", year: "2-digit" })
                              : "No Exp";
                            return (
                              <button
                                key={batch.id}
                                type="button"
                                onClick={() => selectItemBatch(item.id, batch)}
                                className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                                  isSelected
                                    ? "bg-medical-blue-600 text-white border-medical-blue-600 shadow-xs"
                                    : "bg-white text-slate-600 border-slate-200 hover:border-medical-blue-300 hover:text-medical-blue-700"
                                }`}
                              >
                                ৳{Number(batch.sellingPrice || 0).toFixed(0)} • {expLabel} ({batch.quantity})
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-4 bg-slate-50/85 backdrop-blur-sm border-t border-slate-100 space-y-3.5 shrink-0 rounded-b-2xl">
              {/* Row 1: Customer Selection & Details */}
              <div className="grid grid-cols-2 gap-3 items-end">
                <div className="flex gap-1.5 items-end">
                  <div className="flex-1">
                    <Dropdown 
                      label="Select Customer"
                      labelClass="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5"
                      inputClass="h-[38px] rounded-xl px-3 py-1.5 text-xs font-semibold !text-slate-700 bg-white border border-slate-200 shadow-sm animate-none"
                      options={dropdownOptions}
                      value={selectedCustomerOption}
                      onSelect={(val) => {
                        setSelectedCustomerOption(val);
                        if (val === "Walking Customer") {
                          setSelectedCustomerId("");
                          setCustomerPhone("");
                        } else {
                          const selectedCust = customers.find(c => `${c.name} (${c.status})` === val);
                          if (selectedCust) {
                            setSelectedCustomerId(selectedCust.id);
                            setCustomerPhone(selectedCust.phone);
                            setWalkingCustomerName("");
                          }
                        }
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsNewCustomerModalOpen(true)}
                    className="p-2 bg-white border border-slate-200 rounded-xl text-medical-blue-600 hover:bg-medical-blue-50 hover:border-medical-blue-200 transition-all shadow-sm h-[38px] w-[38px] flex items-center justify-center shrink-0"
                    title="Register New Customer"
                  >
                    <PlusCircle size={18} />
                  </button>
                </div>

                <div>
                  {selectedCustomerOption === "Walking Customer" ? (
                    <InputField 
                      label="Walking Customer Name"
                      placeholder="Name (Optional)"
                      value={walkingCustomerName}
                      onChange={(e) => setWalkingCustomerName(e.target.value)}
                      inputClass="h-[38px] text-xs px-3 py-1.5"
                      labelClass="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5"
                    />
                  ) : (
                    <InputField 
                      label="Customer Phone"
                      placeholder="Phone (Optional)"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      disabled={!!selectedCustomerId}
                      inputClass="h-[38px] text-xs px-3 py-1.5"
                      labelClass="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5"
                    />
                  )}
                </div>
              </div>

              {/* Row 1.5: Phone Number Input for Walking Customer if they want to enter both name & phone */}
              {selectedCustomerOption === "Walking Customer" && (
                <InputField 
                  label="Customer Phone"
                  placeholder="e.g. 01756899699 (Optional)"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  inputClass="h-[38px] text-xs px-3 py-1.5"
                  labelClass="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5"
                />
              )}

              {/* Row 2: Discount & Round Off side-by-side */}
              <div className="grid grid-cols-2 gap-3 items-end">
                <div className="grid grid-cols-4 gap-1.5 items-end">
                  <div className="col-span-3">
                    <InputField 
                       label="Discount"
                       placeholder={discountType === "percent" ? "Dis (%)" : "Dis (৳)"}
                       type="number"
                       value={discountValue || ""}
                       onChange={(e) => setDiscountValue(Number(e.target.value))}
                       inputClass="h-[38px] text-xs px-3 py-1.5"
                       labelClass="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5"
                    />
                  </div>
                  <div className="col-span-1 flex bg-white rounded-xl p-0.5 h-[38px] border border-slate-200 shadow-sm shrink-0">
                    <button
                      type="button"
                      onClick={() => { setDiscountType("percent"); setDiscountValue(0); }}
                      className={`flex-1 text-[10px] font-black rounded-lg transition-all ${discountType === "percent" ? "bg-medical-blue-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-800"}`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={() => { setDiscountType("flat"); setDiscountValue(0); }}
                      className={`flex-1 text-[10px] font-black rounded-lg transition-all ${discountType === "flat" ? "bg-medical-blue-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-800"}`}
                    >
                      ৳
                    </button>
                  </div>
                </div>

                <InputField 
                  label="Additional Round Off"
                  placeholder="e.g. 2 (Optional)"
                  type="number"
                  value={roundOffValue}
                  onChange={(e) => setRoundOffValue(e.target.value)}
                  inputClass="h-[38px] text-xs px-3 py-1.5"
                  labelClass="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5"
                />
              </div>

              {/* Row 3: Payment Split Fields (Cash Paid & Due Amount) */}
              <div className="grid grid-cols-2 gap-3">
                <InputField 
                  label="Paid Amount (৳)"
                  placeholder={totals.total.toFixed(2)}
                  type="number"
                  value={paidAmountInput}
                  onChange={(e) => setPaidAmountInput(e.target.value)}
                  inputClass="h-[38px] text-xs px-3 py-1.5"
                  labelClass="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5"
                />
                <div className="flex flex-col w-full gap-1 font-inter">
                  <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5">Due Amount (৳)</label>
                  <div className="bg-white border border-slate-200 outline-none px-3 text-slate-900 rounded-lg transition-all h-[38px] flex items-center text-xs font-bold shadow-sm">
                    ৳{actualDueAmount.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Outstanding Credit Warnings */}
              {actualDueAmount > 0 && (
                <div className="p-2.5 bg-amber-50 border border-amber-100 rounded-xl flex items-start gap-2 text-[10px] text-amber-800 animate-pulse">
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Outstanding credit detected!</p>
                    <p className="text-slate-600 mt-0.5">৳{actualDueAmount.toFixed(2)} will be added to the customer's due balance.</p>
                  </div>
                </div>
              )}

              {/* Pricing Breakdowns */}
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span>৳{totals.subtotal.toFixed(2)}</span>
                </div>
                {totals.discountAmount > 0 && (
                  <div className="flex justify-between text-slate-500">
                    <span>
                      Discount (
                      {totals.discountType === "percent"
                        ? `${formatDiscountPercent(totals.discountValue)}%`
                        : `${formatDiscountPercent(totals.discountPercent)}% • ৳${totals.discountValue}`}
                      )
                    </span>
                    <span className="text-red-500">- ৳{totals.discountAmount.toFixed(2)}</span>
                  </div>
                )}
                {totals.roundOff > 0 && (
                  <div className="flex justify-between text-slate-500">
                    <span>Round Off</span>
                    <span className="text-red-500">- ৳{totals.roundOff.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-black text-slate-900 pt-1.5 border-t border-slate-200">
                  <span>Total</span>
                  <span className="text-medical-blue-600 font-mono">৳{totals.total.toFixed(2)}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <Button 
                  className="w-full gap-2 h-10 shadow-lg shadow-medical-blue-600/20 rounded-xl text-xs font-bold" 
                  disabled={basket.length === 0 || isRecording} 
                  onClick={handlePay}
                >
                  {isRecording ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  <span>Record Invoice</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Add Customer Modal */}
      <Modal
        isOpen={isNewCustomerModalOpen}
        onClose={() => setIsNewCustomerModalOpen(false)}
        title="Register New Customer"
        footer={
          <div className="flex gap-3 justify-end w-full">
            <Button variant="outline" onClick={() => setIsNewCustomerModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateCustomerInline} disabled={isAdding} className="gap-2">
              {isAdding ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
              <span>Register Customer</span>
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <InputField 
            label="Customer Name" 
            placeholder="e.g. Sajid Ahmed" 
            value={newCustomerForm.name}
            onChange={(e) => setNewCustomerForm({...newCustomerForm, name: e.target.value})}
          />
          <InputField 
            label="Phone Number" 
            placeholder="e.g. 01756899699" 
            value={newCustomerForm.phone}
            onChange={(e) => setNewCustomerForm({...newCustomerForm, phone: e.target.value})}
          />
          <InputField 
            label="Email Address (Optional)" 
            placeholder="e.g. customer@gmail.com" 
            value={newCustomerForm.email}
            onChange={(e) => setNewCustomerForm({...newCustomerForm, email: e.target.value})}
          />
          <div>
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-2">Customer Status</label>
            <div className="flex bg-slate-50 border p-1 rounded-xl gap-1">
              {["Regular", "VIP", "Credit"].map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setNewCustomerForm({...newCustomerForm, status})}
                  className={`flex-1 py-1.5 text-xs font-black rounded-lg transition-all ${newCustomerForm.status === status ? "bg-medical-blue-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* Print Confirmation Modal */}
      <Modal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        title="Sale Completed Successfully!"
        footer={
          <div className="flex gap-3 justify-end w-full">
            <Button variant="outline" onClick={() => setIsPrintModalOpen(false)}>
              Cancel
            </Button>
            <Button 
              className="gap-2" 
              onClick={() => {
                window.print();
                setIsPrintModalOpen(false);
              }}
            >
              <Printer size={18} />
              <span>Print Invoice</span>
            </Button>
          </div>
        }
      >
        <div className="text-center py-6 space-y-3">
          <div className="w-16 h-16 bg-green-50 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-8 h-8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
          </div>
          <h4 className="text-lg font-bold text-slate-900">Sale has been recorded!</h4>
          <p className="text-sm text-slate-500 max-w-xs mx-auto">
            Invoice <span className="font-bold text-slate-800">#{completedSale?.invoiceNo}</span> has been generated. Would you like to print the receipt now?
          </p>
        </div>
      </Modal>

      {/* Hidden Print Area */}
      <PrintInvoice 
        completedSale={completedSale} 
        completedCustomerName={completedCustomerName} 
        completedCustomerPhone={completedCustomerPhone} 
      />

      {/* View Sale Details Modal */}
      <Modal
        isOpen={isViewSaleModalOpen}
        onClose={() => setIsViewSaleModalOpen(false)}
        title={`Sale Details: #${viewingSale?.invoiceNo}`}
        footer={
          <div className="flex flex-wrap gap-3 justify-between w-full">
            <div>
              {!isStaff && viewingSale && !viewingSale.isOnline && (
                <Button
                  variant="outline"
                  onClick={() => openReturnModal(viewingSale)}
                  className="gap-2 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  <RotateCcw size={16} />
                  <span>Return / Refund</span>
                </Button>
              )}
            </div>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setIsViewSaleModalOpen(false)}>
                Close
              </Button>
              <Button 
                className="gap-2" 
                onClick={() => {
                  handlePrintExistingSale(viewingSale);
                }}
              >
                <Printer size={18} />
                <span>Print Receipt</span>
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-6">
          {(() => {
            const viewingDiscount = getSaleDiscountInfo(viewingSale);
            return (
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-slate-500 font-medium uppercase tracking-wider text-[10px]">Invoice No</p>
                  <p className="text-slate-900 font-bold">{viewingSale?.invoiceNo}</p>
                </div>
                <div>
                  <p className="text-slate-500 font-medium uppercase tracking-wider text-[10px]">Date</p>
                  <p className="text-slate-900 font-bold">
                    {viewingSale?.createdAt ? new Date(viewingSale.createdAt).toLocaleString() : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 font-medium uppercase tracking-wider text-[10px]">Total Items</p>
                  <p className="text-slate-900 font-bold">{viewingSale?.items?.length || 0} items</p>
                </div>
                <div>
                  <p className="text-slate-500 font-medium uppercase tracking-wider text-[10px]">Subtotal</p>
                  <p className="text-slate-900 font-bold">৳{viewingDiscount.subtotal.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-slate-500 font-medium uppercase tracking-wider text-[10px]">Discount</p>
                  {viewingDiscount.discountAmount > 0 ? (
                    <p className="text-amber-700 font-bold">
                      {formatDiscountPercent(viewingDiscount.discountPercent)}%{" "}
                      <span className="text-rose-600">(-৳{viewingDiscount.discountAmount.toFixed(2)})</span>
                    </p>
                  ) : (
                    <p className="text-slate-400 font-semibold">0%</p>
                  )}
                </div>
                <div>
                  <p className="text-slate-500 font-medium uppercase tracking-wider text-[10px]">Grand Total</p>
                  <p className="text-medical-blue-600 font-black">৳{viewingSale?.totalAmount?.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-slate-500 font-medium uppercase tracking-wider text-[10px]">Paid Amount</p>
                  <p className="text-emerald-600 font-bold">৳{viewingSale?.paidAmount?.toFixed(2) || "0.00"}</p>
                </div>
                <div>
                  <p className="text-slate-500 font-medium uppercase tracking-wider text-[10px]">Due Balance</p>
                  <p className="text-rose-600 font-black">৳{viewingSale?.dueAmount?.toFixed(2) || "0.00"}</p>
                </div>
              </div>
            );
          })()}

          <div className="border border-slate-100 rounded-xl overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500">
                <tr>
                  <th className="px-4 py-3">Medicine Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-center">Qty</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {viewingSale?.items?.length > 0 ? (
                  viewingSale.items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {item.medicine?.name || 'Unknown Medicine'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 bg-slate-100 px-2 py-1 rounded">
                          {item.medicine?.category || 'Tablet'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-bold">{item.quantity}</td>
                      <td className="px-4 py-3 text-right text-slate-500">৳{item.unitPrice?.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">৳{item.totalPrice?.toFixed(2)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-400 italic">No item details available</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      {/* Itemized Return / Refund Sale Modal */}
      <Modal
        isOpen={Boolean(confirmReturnSale)}
        onClose={() => setConfirmReturnSale(null)}
        title={`Return & Refund — #${confirmReturnSale?.invoiceNo || ""}`}
        footer={
          <div className="flex flex-wrap gap-3 justify-end w-full">
            <Button variant="outline" onClick={() => setConfirmReturnSale(null)}>
              Cancel
            </Button>
            <Button
              disabled={isReturning || !returnSummary.isRefundValid}
              onClick={async () => {
                if (!confirmReturnSale || !returnSummary.isRefundValid) return;
                try {
                  const selectedItems = (confirmReturnSale.items || [])
                    .map((item) => ({
                      saleItemId: item.id,
                      medicineId: item.medicineId,
                      quantity: returnQuantities[item.id] || 0,
                    }))
                    .filter((item) => item.quantity > 0);

                  const res = await returnSale({
                    saleId: confirmReturnSale.id,
                    items: selectedItems,
                    refundAmount: returnSummary.parsedRefund,
                  });
                  const result = res?.sale !== undefined ? res : res?.data || res;
                  setConfirmReturnSale(null);
                  if (result?.isFullReturn || returnSummary.isFullReturn || !result?.sale) {
                    setIsViewSaleModalOpen(false);
                    setViewingSale(null);
                  } else {
                    setViewingSale(result.sale);
                  }
                } catch {
                  // Handled in hook
                }
              }}
              className="gap-2 bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isReturning ? <Loader2 size={16} className="animate-spin" /> : <RotateCcw size={16} />}
              <span>Confirm Refund (৳{returnSummary.parsedRefund.toFixed(2)})</span>
            </Button>
          </div>
        }
      >
        {confirmReturnSale && (
          <div className="space-y-4 text-sm text-slate-600">
            <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  Invoice Total:{" "}
                  <strong className="text-slate-900">৳{(confirmReturnSale.totalAmount || 0).toFixed(2)}</strong>
                </span>
                {(() => {
                  const { discountAmount, discountPercent } = getSaleDiscountInfo(confirmReturnSale);
                  return discountAmount > 0 ? (
                    <span className="text-amber-700 font-semibold">
                      (Discount: {formatDiscountPercent(discountPercent)}% • -৳{discountAmount.toFixed(2)})
                    </span>
                  ) : null;
                })()}
                {(confirmReturnSale.dueAmount || 0) > 0 && (
                  <span className="text-rose-600 font-semibold">
                    (Due: ৳{confirmReturnSale.dueAmount.toFixed(2)})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAllReturnQuantities(true)}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800 bg-teal-50 hover:bg-teal-100 px-2.5 py-1 rounded-lg transition-colors"
                >
                  Return All
                </button>
                <button
                  type="button"
                  onClick={() => setAllReturnQuantities(false)}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-200/70 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition-colors"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {(confirmReturnSale.items || []).map((item) => {
                const qty = returnQuantities[item.id] || 0;
                const unitPrice = item.unitPrice || 0;
                const lineReturnTotal = qty * unitPrice;
                const medName = item.medicine?.name || "Unknown Medicine";
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors ${
                      qty > 0
                        ? "bg-rose-50/50 border-rose-200"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900 truncate">{medName}</p>
                      <p className="text-xs text-slate-500">
                        Sold: <strong>{item.quantity}</strong> × ৳{unitPrice.toFixed(2)}
                        {qty > 0 && (
                          <span className="ml-2 text-rose-600 font-semibold">
                            → Return ৳{lineReturnTotal.toFixed(2)}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={qty <= 0}
                        onClick={() => updateReturnQuantity(item.id, qty - 1, item.quantity)}
                        className="w-7 h-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                        aria-label={`Decrease return quantity for ${medName}`}
                      >
                        <Minus size={14} />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={item.quantity}
                        value={qty}
                        onChange={(e) => updateReturnQuantity(item.id, e.target.value, item.quantity)}
                        className="w-12 text-center font-semibold text-slate-900 border border-slate-200 rounded-lg py-1 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
                      />
                      <button
                        type="button"
                        disabled={qty >= item.quantity}
                        onClick={() => updateReturnQuantity(item.id, qty + 1, item.quantity)}
                        className="w-7 h-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                        aria-label={`Increase return quantity for ${medName}`}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="refund-amount-input" className="font-semibold text-slate-800 text-xs uppercase tracking-wider">
                  Refund Amount (৳)
                </label>
                {isRefundManuallyEdited && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsRefundManuallyEdited(false);
                      setRefundAmountInput(String(returnSummary.suggestedRefund));
                    }}
                    className="text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Reset to Suggested (৳{returnSummary.suggestedRefund.toFixed(2)})
                  </button>
                )}
              </div>
              <input
                id="refund-amount-input"
                type="number"
                min={0}
                max={returnSummary.maxRefund}
                step="0.01"
                value={refundAmountInput}
                onChange={(e) => {
                  setIsRefundManuallyEdited(true);
                  setRefundAmountInput(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-bold text-base focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
              />
              {!returnSummary.isRefundValid && returnSummary.returnedUnits > 0 && (
                <p className="text-xs text-rose-600 font-medium">
                  Refund amount must be between ৳0 and ৳{returnSummary.maxRefund.toFixed(2)}.
                </p>
              )}
              <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                <div className="bg-white border border-slate-200 rounded-lg p-2">
                  <span className="text-slate-400 block">Returning</span>
                  <strong className="text-slate-900">
                    {returnSummary.returnedUnits} / {returnSummary.totalSoldUnits} pcs
                  </strong>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-2">
                  <span className="text-slate-400 block">Due Adjusted</span>
                  <strong className="text-amber-600">৳{returnSummary.dueReduction.toFixed(2)}</strong>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-2">
                  <span className="text-slate-400 block">Cash Refund</span>
                  <strong className="text-rose-600">৳{returnSummary.cashRefund.toFixed(2)}</strong>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                {returnSummary.returnedUnits === 0
                  ? "Select at least 1 medicine quantity above to process a return."
                  : returnSummary.isFullReturn
                    ? "Full return: all item stocks will be restored and this invoice will be removed."
                    : "Partial return: selected item stocks will be restored and invoice balance will be updated."}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
