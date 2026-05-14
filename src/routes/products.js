import { Router } from 'express';

export const createProductsRouter = ({ allAsync, runAsync, verifyToken, authorizeRoles }) => {
  const router = Router();

  router.get('/', verifyToken, authorizeRoles('admin', 'manager', 'cashier'), async (_req, res) => {
    try {
      const products = await allAsync('SELECT * FROM products ORDER BY product_name');
      res.json(products);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/', verifyToken, authorizeRoles('admin', 'manager'), async (req, res) => {
    try {
      const { product_name, category, price, cost_price, quantity, barcode, supplier, description } = req.body;
      const result = await runAsync(
        'INSERT INTO products (product_name, category, price, cost_price, quantity, barcode, supplier, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [product_name, category, price, cost_price, quantity, barcode, supplier, description]
      );

      await runAsync('INSERT INTO inventory (product_id, quantity_in_stock) VALUES (?, ?)', [result.lastID, quantity]);

      res.json({ id: result.lastID, message: 'Product added successfully' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.put('/:id', verifyToken, authorizeRoles('admin', 'manager'), async (req, res) => {
    try {
      const { product_name, category, price, cost_price, quantity, barcode, supplier, description } = req.body;
      await runAsync(
        'UPDATE products SET product_name = ?, category = ?, price = ?, cost_price = ?, quantity = ?, barcode = ?, supplier = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [product_name, category, price, cost_price, quantity, barcode, supplier, description, req.params.id]
      );

      await runAsync('UPDATE inventory SET quantity_in_stock = ? WHERE product_id = ?', [quantity, req.params.id]);

      res.json({ message: 'Product updated successfully' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/:id', verifyToken, authorizeRoles('admin', 'manager'), async (req, res) => {
    try {
      await runAsync('DELETE FROM inventory WHERE product_id = ?', [req.params.id]);
      await runAsync('DELETE FROM products WHERE id = ?', [req.params.id]);
      res.json({ message: 'Product deleted successfully' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/search/:query', verifyToken, authorizeRoles('admin', 'manager', 'cashier'), async (req, res) => {
    try {
      const query = `%${req.params.query}%`;
      const products = await allAsync('SELECT * FROM products WHERE barcode LIKE ? OR product_name LIKE ? LIMIT 10', [query, query]);
      res.json(products);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};
