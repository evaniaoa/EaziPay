import { Router } from 'express';

export const createSalesRouter = ({ allAsync, getAsync, runAsync, verifyToken, authorizeRoles }) => {
  const router = Router();
  const LOYALTY_POINT_SPEND_UNIT = 10; // 1 point for every GH₵10 spent.

  router.post('/', verifyToken, authorizeRoles('cashier'), async (req, res) => {
    try {
      const { items, customer_id, payment_method, discount_amount, notes } = req.body;
      const customerId = customer_id ? Number(customer_id) : null;
      const sale_id = `SALE-${Date.now()}`;
      let total_amount = 0;
      const tax_rate = 0.15;

      if (customer_id && (!Number.isInteger(customerId) || customerId <= 0)) {
        return res.status(400).json({ error: 'Invalid customer id' });
      }

      for (const item of items) {
        total_amount += item.total_price;
      }

      const tax_amount = total_amount * tax_rate;
      const final_total = total_amount + tax_amount - (discount_amount || 0);
      const earnedPoints = final_total > 0 ? Math.max(1, Math.floor(final_total / LOYALTY_POINT_SPEND_UNIT)) : 0;

      const saleResult = await runAsync(
        'INSERT INTO sales (sale_id, user_id, customer_id, total_amount, discount_amount, tax_amount, payment_method, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [sale_id, req.user.id, customerId || null, total_amount, discount_amount || 0, tax_amount, payment_method, notes]
      );

      for (const item of items) {
        await runAsync(
          'INSERT INTO sales_items (sale_id, product_id, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?)',
          [saleResult.lastID, item.product_id, item.quantity, item.unit_price, item.total_price]
        );

        await runAsync('UPDATE products SET quantity = quantity - ? WHERE id = ?', [item.quantity, item.product_id]);
        await runAsync('UPDATE inventory SET quantity_in_stock = quantity_in_stock - ? WHERE product_id = ?', [item.quantity, item.product_id]);
      }

      await runAsync('INSERT INTO payments (sale_id, payment_method, amount_paid) VALUES (?, ?, ?)', [saleResult.lastID, payment_method, final_total]);

      if (customerId) {
        await runAsync(
          'UPDATE customers SET total_spent = COALESCE(total_spent, 0) + ?, loyalty_points = COALESCE(loyalty_points, 0) + ? WHERE id = ?',
          [final_total, earnedPoints, customerId]
        );
      }

      res.json({
        sale_id,
        sale_db_id: saleResult.lastID,
        total_amount: final_total,
        loyalty_points_earned: customerId ? earnedPoints : 0,
        message: 'Sale created successfully'
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/', verifyToken, authorizeRoles('admin', 'manager'), async (_req, res) => {
    try {
      const sales = await allAsync(`
        SELECT s.*, u.username, c.customer_name FROM sales s
        LEFT JOIN users u ON s.user_id = u.id
        LEFT JOIN customers c ON s.customer_id = c.id
        ORDER BY s.created_at DESC
      `);
      res.json(sales);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/:id', verifyToken, authorizeRoles('admin', 'manager', 'cashier'), async (req, res) => {
    try {
      const sale = await getAsync('SELECT * FROM sales WHERE id = ?', [req.params.id]);
      if (!sale) {
        return res.status(404).json({ error: 'Sale not found' });
      }

      const items = await allAsync(
        'SELECT si.*, p.product_name FROM sales_items si JOIN products p ON si.product_id = p.id WHERE si.sale_id = ?',
        [sale.id]
      );

      res.json({ ...sale, items });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};
