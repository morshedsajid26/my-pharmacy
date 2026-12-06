import * as orderService from './user-order.service.js';

export const createOnlineOrder = async (req, res) => {
  try {
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const result = await orderService.createOnlineOrderService(req.user, req.body, baseUrl);
    return res.status(201).json({ success: true, message: 'Order placed successfully', ...result });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const retryOrderPayment = async (req, res) => {
  try {
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const result = await orderService.retryOrderPaymentService(req.user, req.params.id, baseUrl);
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const cancelMyOrder = async (req, res) => {
  try {
    const order = await orderService.cancelCustomerOrderService(req.user.id, req.params.id);
    return res.status(200).json({ success: true, message: 'Order cancelled', data: order });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const getMyOrders = async (req, res) => {
  try {
    const orders = await orderService.getCustomerOrdersService(req.user.id);
    return res.status(200).json({ success: true, count: orders.length, data: orders });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getCustomerOverviewStats = async (req, res) => {
  try {
    const stats = await orderService.getCustomerStatsService(req.user.id);
    return res.status(200).json({ success: true, data: stats });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
