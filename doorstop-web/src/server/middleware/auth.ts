import { Request, Response, NextFunction } from 'express';
import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import bcrypt from 'bcryptjs';
import { getDb } from '../db/database.js';

interface User {
  id: number;
  username: string;
  display_name: string;
  role: string;
  email: string;
}

export function setupAuth(app: import('express').Express): void {
  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const db = getDb();
        const user = db
          .prepare('SELECT * FROM users WHERE username = ?')
          .get(username) as (User & { password_hash: string }) | undefined;

        if (!user) {
          return done(null, false, { message: 'Invalid username or password' });
        }

        const valid = await bcrypt.compare(password, user.password_hash);
        if (!valid) {
          return done(null, false, { message: 'Invalid username or password' });
        }

        return done(null, { id: user.id, username: user.username, role: user.role, display_name: user.display_name, email: user.email });
      } catch (e) {
        return done(e);
      }
    })
  );

  passport.serializeUser((user: unknown, done) => {
    done(null, (user as User).id);
  });

  passport.deserializeUser((id: number, done) => {
    try {
      const db = getDb();
      const user = db
        .prepare('SELECT id, username, display_name, role, email FROM users WHERE id = ?')
        .get(id) as User | undefined;
      done(null, user || null);
    } catch (e) {
      done(e);
    }
  });

  app.use(passport.initialize());
  app.use(passport.session());
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ error: 'Authentication required' });
}

export function requireRole(role: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.isAuthenticated()) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const user = req.user as User;
    const roles = ['viewer', 'editor', 'admin'];
    if (roles.indexOf(user.role) >= roles.indexOf(role)) {
      return next();
    }
    res.status(403).json({ error: 'Insufficient permissions' });
  };
}
