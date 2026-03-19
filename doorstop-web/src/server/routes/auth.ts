import { Router, Request, Response } from 'express';
import passport from 'passport';
import bcrypt from 'bcryptjs';
import { getDb } from '../db/database.js';

const router = Router();

// POST /api/v1/auth/login
router.post('/login', (req: Request, res: Response, next) => {
  passport.authenticate('local', (err: Error, user: { username: string; role: string; display_name: string }, info: { message: string }) => {
    if (err) return next(err);
    if (!user) return res.status(401).json({ error: info?.message || 'Authentication failed' });

    req.logIn(user, (loginErr) => {
      if (loginErr) return next(loginErr);
      res.json({ user: { username: user.username, role: user.role, display_name: user.display_name } });
    });
  })(req, res, next);
});

// POST /api/v1/auth/logout
router.post('/logout', (req: Request, res: Response) => {
  req.logout(() => {
    res.json({ status: 'logged out' });
  });
});

// GET /api/v1/auth/me
router.get('/me', (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  const user = req.user as { username: string; role: string; display_name: string; email: string };
  res.json({ user: { username: user.username, role: user.role, display_name: user.display_name, email: user.email } });
});

// GET /api/v1/auth/users (admin only)
router.get('/users', (req: Request, res: Response) => {
  if (!req.isAuthenticated()) return res.status(401).json({ error: 'Not authenticated' });
  const user = req.user as { role: string };
  if (user.role !== 'admin') return res.status(403).json({ error: 'Admin required' });

  const db = getDb();
  const users = db.prepare('SELECT id, username, display_name, email, role, created_at FROM users').all();
  res.json(users);
});

// POST /api/v1/auth/users (admin only)
router.post('/users', async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) return res.status(401).json({ error: 'Not authenticated' });
  const user = req.user as { role: string };
  if (user.role !== 'admin') return res.status(403).json({ error: 'Admin required' });

  const { username, password, display_name, email, role } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'username and password required' });

  const hash = await bcrypt.hash(password, 10);
  const db = getDb();
  try {
    const result = db.prepare(
      'INSERT INTO users (username, password_hash, display_name, email, role) VALUES (?, ?, ?, ?, ?)'
    ).run(username, hash, display_name || username, email || '', role || 'editor');
    res.status(201).json({ id: result.lastInsertRowid, username });
  } catch (e) {
    res.status(400).json({ error: 'Username already exists' });
  }
});

export default router;
