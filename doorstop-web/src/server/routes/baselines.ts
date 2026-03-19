import { Router, Request, Response } from 'express';
import {
  listBaselines,
  getBaseline,
  createBaseline,
  getBaselineItems,
  diffBaselines,
  deleteBaseline,
} from '../services/baselineService.js';
import { sseManager } from '../services/sseManager.js';

const router = Router();

// GET /api/v1/baselines
router.get('/', async (req: Request, res: Response) => {
  try {
    const baselines = await listBaselines();
    res.json(baselines);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// POST /api/v1/baselines
router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ error: 'name is required' });

    const username = (req.user as { username?: string })?.username || 'anonymous';
    const baseline = await createBaseline(name, description || '', username);

    sseManager.broadcast('baseline_created', {
      id: baseline.id,
      name: baseline.name,
      itemCount: baseline.item_count,
    });

    res.status(201).json(baseline);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/baselines/:id
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const baseline = await getBaseline(req.params.id);
    if (!baseline) return res.status(404).json({ error: 'Baseline not found' });
    res.json(baseline);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/baselines/:id/items
router.get('/:id/items', async (req: Request, res: Response) => {
  try {
    const items = getBaselineItems(req.params.id);
    res.json(items);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/baselines/:id1/diff/:id2
router.get('/:id1/diff/:id2', async (req: Request, res: Response) => {
  try {
    const diff = diffBaselines(req.params.id1, req.params.id2);
    res.json(diff);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// DELETE /api/v1/baselines/:id
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    deleteBaseline(req.params.id);
    res.json({ status: 'deleted' });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
