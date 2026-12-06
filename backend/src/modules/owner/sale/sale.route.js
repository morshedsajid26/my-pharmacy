import express from 'express';
import { getSalesHistory, recordSale, returnSale } from './sale.controller.js';
import { validateSaleInput } from './sale.validation.js';
import { protect, requireStaffOrAdmin, requireOwner } from '../../../middlewares/auth.js';

const router = express.Router();

router.use(protect, requireStaffOrAdmin);

router.get('/', getSalesHistory);
router.post('/', validateSaleInput, recordSale);
router.post('/:id/return', requireOwner, returnSale);

export default router;
