import jwt from 'jsonwebtoken';

export const createVerifyToken = (jwtSecret) => {
  return (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token provided' });

    try {
      const decoded = jwt.verify(token, jwtSecret);
      req.user = decoded;
      next();
    } catch {
      res.status(401).json({ error: 'Invalid token' });
    }
  };
};

export const createAuthorizeRoles = (...allowedRoles) => {
  const allowed = new Set(allowedRoles.map((role) => String(role).toLowerCase()));
  return (req, res, next) => {
    const role = String(req.user?.role || '').toLowerCase();
    if (!allowed.has(role)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action' });
    }
    next();
  };
};
