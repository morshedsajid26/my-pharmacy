import React from "react";

export function formatDiscountPercent(percent) {
  const numeric = Number(percent);
  if (!Number.isFinite(numeric) || numeric <= 0) return "0";
  return String(Number(numeric.toFixed(2)));
}

export function getSaleDiscountInfo(sale) {
  if (!sale) {
    return {
      subtotal: 0,
      discountAmount: 0,
      discountPercent: 0,
      roundOff: 0,
      totalDeduction: 0,
    };
  }

  const subtotal = Number(
    (sale.items || [])
      .reduce((acc, item) => {
        const lineTotal =
          item.totalPrice !== undefined && item.totalPrice !== null
            ? Number(item.totalPrice)
            : Number(item.unitPrice || 0) * Number(item.quantity || 0);
        return acc + (Number.isFinite(lineTotal) ? lineTotal : 0);
      }, 0)
      .toFixed(2)
  );
  const totalAmount = Number((sale.totalAmount || 0).toFixed(2));
  const totalDeduction = Number(Math.max(0, subtotal - totalAmount).toFixed(2));

  if (sale.discountMeta) {
    const discountAmount = Number(
      Math.max(0, Number(sale.discountMeta.discountAmount || 0)).toFixed(2)
    );
    const roundOff = Number(
      Math.max(0, Number(sale.discountMeta.roundOff || 0)).toFixed(2)
    );
    const metaValue = Number(sale.discountMeta.discountValue || 0);
    const discountPercent =
      sale.discountMeta.discountType === "percent" && metaValue > 0
        ? Number(metaValue.toFixed(2))
        : subtotal > 0 && discountAmount > 0
          ? Number(((discountAmount / subtotal) * 100).toFixed(2))
          : 0;

    return {
      subtotal,
      discountAmount,
      discountPercent,
      roundOff,
      totalDeduction,
    };
  }

  const discountAmount = totalDeduction;
  const discountPercent =
    subtotal > 0 && discountAmount > 0
      ? Number(((discountAmount / subtotal) * 100).toFixed(2))
      : 0;

  return {
    subtotal,
    discountAmount,
    discountPercent,
    roundOff: 0,
    totalDeduction,
  };
}

export const PrintInvoice = ({
  completedSale,
  completedCustomerName,
  completedCustomerPhone,
}) => {
  if (!completedSale) return null;

  const { subtotal, discountAmount, discountPercent, roundOff } =
    getSaleDiscountInfo(completedSale);
  const formattedPaidAmount =
    completedSale.paidAmount !== undefined &&
    completedSale.paidAmount !== null &&
    (completedSale.paidAmount > 0 || completedSale.dueAmount > 0)
      ? Number(completedSale.paidAmount).toFixed(2)
      : Number(completedSale.totalAmount || 0).toFixed(2);

  return (
    <div
      id="print-area"
      className="hidden print:block receipt-width bg-white mx-auto text-slate-900 font-mono text-[10px] leading-normal"
    >
      <div className="text-center space-y-1.5 border-b border-dashed border-slate-300 pb-4">
        <h2 className="text-xl font-bold uppercase tracking-wider">
          SNS Pharmacy
        </h2>
        <p className="text-[10px] text-slate-600">Mirpur, Dhaka, Bangladesh</p>
        <p className="text-[10px] text-slate-600">Phone: +880 1756-899699</p>
      </div>

      <div className="py-3 space-y-1 text-[11px] border-b border-dashed border-slate-300">
        <p>
          <strong>Invoice No:</strong> {completedSale.invoiceNo}
        </p>
        <p>
          <strong>Date:</strong>{" "}
          {new Date(completedSale.createdAt).toLocaleString()}
        </p>
        <p>
          <strong>Customer:</strong>{" "}
          {completedCustomerName || "Walking Customer"}
        </p>
        <p>
          <strong>Phone:</strong> {completedCustomerPhone || "N/A"}
        </p>
      </div>

      <table className="w-full text-[11px] my-3 border-b border-dashed border-slate-300 pb-3">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="text-left pb-1">Item</th>
            <th className="text-left pb-1">Cat</th>
            <th className="text-center pb-1">Qty</th>
            <th className="text-right pb-1">Price</th>
            <th className="text-right pb-1">Total</th>
          </tr>
        </thead>
        <tbody>
          {completedSale.items?.map((item, idx) => (
            <tr key={idx}>
              <td className="py-1">{item.medicine?.name || "Medicine"}</td>
              <td className="py-1 uppercase text-[9px] text-slate-600">
                {item.medicine?.category || "Tablet"}
              </td>
              <td className="text-center py-1">{item.quantity}</td>
              <td className="text-right py-1">৳{item.unitPrice?.toFixed(2)}</td>
              <td className="text-right py-1">
                ৳{item.totalPrice?.toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="space-y-1 text-[11px] text-right">
        <div className="flex justify-between">
          <span>Subtotal:</span>
          <span>৳{subtotal.toFixed(2)}</span>
        </div>
        {discountAmount > 0 && (
          <div className="flex justify-between text-red-600">
            <span>Discount ({formatDiscountPercent(discountPercent)}%):</span>
            <span>- ৳{discountAmount.toFixed(2)}</span>
          </div>
        )}
        {roundOff > 0 && (
          <div className="flex justify-between text-red-600">
            <span>Round Off:</span>
            <span>- ৳{roundOff.toFixed(2)}</span>
          </div>
        )}
        <div className="flex justify-between font-black text-sm pt-2 border-t border-dashed border-slate-300">
          <span>Grand Total:</span>
          <span>৳{completedSale.totalAmount?.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>Amount Paid:</span>
          <span>৳{formattedPaidAmount}</span>
        </div>
        {completedSale.dueAmount > 0 && (
          <div className="flex justify-between text-rose-600 font-bold">
            <span>Remaining Due:</span>
            <span>৳{completedSale.dueAmount.toFixed(2)}</span>
          </div>
        )}
      </div>

      <div className="text-center text-[10px] mt-6 pt-4 border-t border-dashed border-slate-300 space-y-1 text-slate-500">
        <p className="font-bold text-slate-700">Thank You for Your Visit!</p>
        <p>Get Well Soon.</p>
      </div>
    </div>
  );
};
