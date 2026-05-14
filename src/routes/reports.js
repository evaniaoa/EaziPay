import { Router } from 'express';

export const createReportsRouter = ({ allAsync, verifyToken, authorizeRoles }) => {
  const router = Router();

  router.get('/daily-sales', verifyToken, authorizeRoles('admin', 'manager'), async (_req, res) => {
    try {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const sales = await allAsync(
        `SELECT
           SUM(COALESCE(total_amount, 0) + COALESCE(tax_amount, 0) - COALESCE(discount_amount, 0)) as total_sales,
           COUNT(*) as transaction_count
         FROM sales
         WHERE DATE(created_at, 'localtime') = ?`,
        [today]
      );

      res.json(sales[0]);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/product-sales', verifyToken, authorizeRoles('admin', 'manager'), async (_req, res) => {
    try {
      const report = await allAsync(`
        SELECT p.product_name, SUM(si.quantity) as total_quantity, SUM(si.total_price) as total_revenue
        FROM sales_items si
        JOIN products p ON si.product_id = p.id
        GROUP BY p.id
        ORDER BY total_revenue DESC
        LIMIT 20
      `);

      res.json(report);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/inventory', verifyToken, authorizeRoles('admin', 'manager'), async (_req, res) => {
    try {
      const inventory = await allAsync(`
        SELECT p.id, p.product_name, p.category, i.quantity_in_stock, i.low_stock_alert
        FROM inventory i
        JOIN products p ON i.product_id = p.id
        WHERE i.quantity_in_stock <= i.low_stock_alert
        ORDER BY i.quantity_in_stock ASC
      `);

      res.json(inventory);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};
