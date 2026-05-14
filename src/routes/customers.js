import { Router } from 'express';

export const createCustomersRouter = ({ allAsync, runAsync, verifyToken, authorizeRoles }) => {
  const router = Router();

  router.get('/', verifyToken, authorizeRoles('admin', 'manager', 'cashier'), async (_req, res) => {
    try {
      const customers = await allAsync('SELECT * FROM customers ORDER BY customer_name');
      res.json(customers);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/', verifyToken, authorizeRoles('admin', 'manager', 'cashier'), async (req, res) => {
    try {
      const customerName = String(req.body.customer_name || '').trim();
      const phone = req.body.phone ? String(req.body.phone).trim() : null;
      const email = req.body.email ? String(req.body.email).trim() : null;
      const address = req.body.address ? String(req.body.address).trim() : null;

      if (!customerName) {
        return res.status(400).json({ error: 'Customer name is required' });
      }

      const result = await runAsync('INSERT INTO customers (customer_name, phone, email, address) VALUES (?, ?, ?, ?)', [
        customerName,
        phone || null,
        email || null,
        address || null
      ]);

      res.json({ id: result.lastID, message: 'Customer added successfully' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/:id', verifyToken, authorizeRoles('admin', 'manager', 'cashier'), async (req, res) => {
    try {
      const customerId = Number(req.params.id);
      if (!Number.isInteger(customerId) || customerId <= 0) {
        return res.status(400).json({ error: 'Invalid customer id' });
      }

      const result = await runAsync('DELETE FROM customers WHERE id = ?', [customerId]);
      if (!result.changes) {
        return res.status(404).json({ error: 'Customer not found' });
      }

      res.json({ message: 'Customer deleted successfully' });
    } catch (err) {
      if (String(err.message || '').toLowerCase().includes('foreign key constraint')) {
        return res.status(409).json({ error: 'Cannot delete customer with existing sales records' });
      }
      res.status(400).json({ error: err.message });
    }
  });

  return router;
};
