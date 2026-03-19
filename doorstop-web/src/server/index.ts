import 'dotenv/config';
import express from 'express';
import session from 'express-session';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';

import { initDb } from './db/database.js';
import { setupAuth } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';

import documentsRouter from './routes/documents.js';
import itemsRouter from './routes/items.js';
import traceabilityRouter from './routes/traceability.js';
import baselinesRouter from './routes/baselines.js';
import searchRouter from './routes/search.js';
import validateRouter from './routes/validate.js';
import gitRouter from './routes/git.js';
import importRouter from './routes/importExport.js';
import eventsRouter from './routes/events.js';
import authRouter from './routes/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

// Initialize database
try {
  initDb();
} catch (e) {
  console.error('Database initialization failed:', e);
  process.exit(1);
}

// Middleware
app.use(helmet({
  contentSecurityPolicy: false, // Disabled for dev convenience
}));
app.use(compression());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? false : 'http://localhost:5173',
  credentials: true,
}));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Sessions
app.use(session({
  secret: process.env.SECRET_KEY || 'doorstop-web-dev-secret-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  },
}));

// Auth
setupAuth(app);

// API Routes
const api = '/api/v1';
app.use(`${api}/auth`, authRouter);
app.use(`${api}/documents`, documentsRouter);
app.use(`${api}/items`, itemsRouter);
app.use(`${api}/traceability`, traceabilityRouter);
app.use(`${api}/coverage`, traceabilityRouter);
app.use(`${api}/tree`, traceabilityRouter);
app.use(`${api}/baselines`, baselinesRouter);
app.use(`${api}/search`, searchRouter);
app.use(`${api}/validate`, validateRouter);
app.use(`${api}/git`, gitRouter);
app.use(`${api}/export`, importRouter);
app.use(`${api}/import`, importRouter);
app.use(`${api}/events`, eventsRouter);

// Suggest next key for a document
app.get(`${api}/documents/:prefix/suggest-key`, async (req, res) => {
  try {
    const { getBridge } = await import('./services/doorstopBridge.js');
    const bridge = getBridge();
    const result = await bridge.getItems(req.params.prefix);
    if (!result.ok || !result.data) return res.status(500).json({ error: result.error });

    const prefix = req.params.prefix;
    const numbers = result.data
      .map((i) => parseInt(i.uid.replace(prefix, ''), 10))
      .filter((n) => !isNaN(n));
    const maxNum = Math.max(0, ...numbers);
    const digits = 3; // Default
    const suggested = `${prefix}${String(maxNum + 1).padStart(digits, '0')}`;
    res.json({ suggested, next: maxNum + 1 });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', version: '1.0.0', timestamp: new Date().toISOString() });
});

// Serve static frontend in production
if (process.env.NODE_ENV === 'production') {
  const clientPath = path.join(__dirname, '../../client');
  app.use(express.static(clientPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientPath, 'index.html'));
  });
}

// Error handler (must be last)
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`\n🚀 Doorstop Web server started`);
  console.log(`   API:      http://localhost:${PORT}/api/v1`);
  console.log(`   Repo:     ${process.env.REPO_PATH || '.'}`);
  console.log(`   DB:       ${process.env.DB_PATH || './data/doorstop-web.db'}`);
  if (process.env.NODE_ENV !== 'production') {
    console.log(`   Frontend: http://localhost:5173 (Vite dev server)`);
  }
});

export default app;
