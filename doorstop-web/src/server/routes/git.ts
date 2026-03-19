import { Router, Request, Response } from 'express';
import {
  getStatus,
  getLog,
  getDiff,
  commit,
  getBranches,
  checkout,
} from '../services/gitService.js';

const router = Router();

// GET /api/v1/git/status
router.get('/status', async (req: Request, res: Response) => {
  try {
    const status = await getStatus();
    res.json(status);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// POST /api/v1/git/commit
router.post('/commit', async (req: Request, res: Response) => {
  try {
    const { message, files } = req.body;
    if (!message) return res.status(400).json({ error: 'message is required' });
    const hash = await commit(message, files);
    res.json({ hash, message });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/git/log
router.get('/log', async (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
    const skip = req.query.skip ? parseInt(req.query.skip as string, 10) : 0;
    const log = await getLog(limit, skip);
    res.json(log);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/git/diff
router.get('/diff', async (req: Request, res: Response) => {
  try {
    const diff = await getDiff();
    res.json({ diff });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/git/branches
router.get('/branches', async (req: Request, res: Response) => {
  try {
    const branches = await getBranches();
    res.json(branches);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// POST /api/v1/git/checkout
router.post('/checkout', async (req: Request, res: Response) => {
  try {
    const { branch } = req.body;
    if (!branch) return res.status(400).json({ error: 'branch is required' });
    await checkout(branch);
    res.json({ branch });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
