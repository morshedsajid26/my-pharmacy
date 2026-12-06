import * as saleService from './sale.service.js';

export const getSalesHistory = async (req, res) => {
  try {
    const sales = await saleService.getSalesHistoryService(req.user);
    return res.status(200).json({ success: true, count: sales.length, data: sales });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const recordSale = async (req, res) => {
  try {
    const sale = await saleService.recordSaleService(req.body, req.user?.id || null);
    return res.status(201).json({ success: true, message: 'Sale recorded successfully', data: sale });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const returnSale = async (req, res) => {
  try {
    const result = await saleService.returnSaleService(req.params.id, req.body);
    return res.status(200).json({
      success: true,
      message: `Sale #${result.invoiceNo} ${result.isFullReturn ? 'returned' : 'partially returned'} (Refund: ৳${result.refundedAmount})`,
      data: result,
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};
