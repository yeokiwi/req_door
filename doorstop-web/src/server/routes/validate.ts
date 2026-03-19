import { Router, Request, Response } from 'express';
import { getBridge } from '../services/doorstopBridge.js';

const router = Router();

// GET /api/v1/validate
router.get('/', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.validate();
    if (!result.ok) return res.status(500).json({ error: result.error });
    res.json(result.data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/validate/:prefix
router.get('/:prefix', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.validateDocument(req.params.prefix);
    if (!result.ok) return res.status(500).json({ error: result.error });
    res.json(result.data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
