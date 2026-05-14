import { Router } from 'express';
import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const createAuthRouter = ({ allAsync, getAsync, runAsync, jwtSecret, verifyToken, authorizeRoles }) => {
  const router = Router();

  router.post('/login', async (req, res) => {
    try {
      const { username, password, role } = req.body;
      const user = await getAsync('SELECT * FROM users WHERE username = ? AND is_active = 1', [username]);

      if (!user) return res.status(401).json({ error: 'Invalid credentials' });

      if (role && String(user.role).toLowerCase() !== String(role).toLowerCase()) {
        return res.status(401).json({ error: 'Selected role does not match this account' });
      }

      const validPassword = await bcryptjs.compare(password, user.password);
      if (!validPassword) return res.status(401).json({ error: 'Invalid credentials' });

      const token = jwt.sign({ id: user.id, role: user.role }, jwtSecret, { expiresIn: '24h' });
      res.json({ token, user: { id: user.id, username: user.username, role: user.role, full_name: user.full_name } });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/register', verifyToken, authorizeRoles('admin', 'manager'), async (req, res) => {
    try {
      const requesterRole = String(req.user?.role || '').toLowerCase();
      const username = String(req.body.username || '').trim();
      const password = String(req.body.password || '').trim();
      const email = req.body.email ? String(req.body.email).trim() : null;
      const full_name = req.body.full_name ? String(req.body.full_name).trim() : null;
      const role = String(req.body.role || 'cashier').toLowerCase();

      if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
      }

      if (!['admin', 'manager', 'cashier'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
      }

      // Managers cannot create admin users.
      if (requesterRole === 'manager' && role === 'admin') {
        return res.status(403).json({ error: 'Managers cannot create admin users' });
      }

      const hashedPassword = await bcryptjs.hash(password, 10);

      await runAsync(
        'INSERT INTO users (username, password, email, full_name, role) VALUES (?, ?, ?, ?, ?)',
        [username, hashedPassword, email || null, full_name || null, role]
      );

      res.json({ message: 'User registered successfully' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/users', verifyToken, authorizeRoles('admin', 'manager'), async (_req, res) => {
    try {
      const users = await allAsync(
        'SELECT id, username, email, full_name, role, is_active, created_at FROM users ORDER BY username'
      );
      res.json(users);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.patch('/users/:id', verifyToken, authorizeRoles('admin', 'manager'), async (req, res) => {
    try {
      const requesterRole = String(req.user?.role || '').toLowerCase();
      const targetId = Number(req.params.id);
      const requestedRole = req.body.role ? String(req.body.role).toLowerCase() : null;
      const requestedActive = req.body.is_active;

      if (!Number.isInteger(targetId) || targetId <= 0) {
        return res.status(400).json({ error: 'Invalid user id' });
      }

      const existing = await getAsync('SELECT id, role FROM users WHERE id = ?', [targetId]);
      if (!existing) {
        return res.status(404).json({ error: 'User not found' });
      }

      if (requestedRole && !['admin', 'manager', 'cashier'].includes(requestedRole)) {
        return res.status(400).json({ error: 'Invalid role' });
      }

      // Managers cannot modify admin users or grant admin role.
      if (requesterRole === 'manager') {
        if (String(existing.role).toLowerCase() === 'admin') {
          return res.status(403).json({ error: 'Managers cannot modify admin users' });
        }
        if (requestedRole === 'admin') {
          return res.status(403).json({ error: 'Managers cannot assign admin role' });
        }
      }

      const updates = [];
      const params = [];

      if (requestedRole) {
        updates.push('role = ?');
        params.push(requestedRole);
      }

      if (requestedActive !== undefined) {
        const active = Number(requestedActive) === 1 ? 1 : 0;
        updates.push('is_active = ?');
        params.push(active);
      }

      if (!updates.length) {
        return res.status(400).json({ error: 'No updatable fields supplied' });
      }

      params.push(targetId);
      await runAsync(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);

      res.json({ message: 'User updated successfully' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  return router;
};
