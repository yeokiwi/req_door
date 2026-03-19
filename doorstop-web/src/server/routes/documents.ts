import { Router, Request, Response } from 'express';
import { getBridge } from '../services/doorstopBridge.js';
import { sseManager } from '../services/sseManager.js';

const router = Router();

// GET /api/v1/documents
router.get('/', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.listDocuments();
    if (!result.ok) return res.status(500).json({ error: result.error });
    res.json(result.data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/documents/:prefix
router.get('/:prefix', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.listDocuments();
    if (!result.ok) return res.status(500).json({ error: result.error });
    const doc = result.data?.find((d) => d.prefix === req.params.prefix);
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    res.json(doc);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// POST /api/v1/documents
router.post('/', async (req: Request, res: Response) => {
  try {
    const { prefix, path, parent, sep, digits } = req.body;
    if (!prefix || !path) return res.status(400).json({ error: 'prefix and path are required' });
    const bridge = getBridge();
    const result = await bridge.createDocument(prefix, path, parent, sep, digits);
    if (!result.ok) return res.status(500).json({ error: result.error });
    sseManager.broadcast('document_created', { prefix });
    res.status(201).json(result.data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/documents/:prefix/items
router.get('/:prefix/items', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.getItems(req.params.prefix);
    if (!result.ok) return res.status(500).json({ error: result.error });

    let items = result.data || [];

    // Filtering
    const { search, page = '1', limit = '100', sort = 'level', order = 'asc' } = req.query;
    const filter = req.query.filter as Record<string, string> || {};

    if (search) {
      const q = (search as string).toLowerCase();
      items = items.filter((i) =>
        i.uid.toLowerCase().includes(q) ||
        i.header.toLowerCase().includes(q) ||
        i.text.toLowerCase().includes(q)
      );
    }

    if (filter.status) {
      const statuses = (filter.status as string).split(',');
      items = items.filter((i) => statuses.includes(String(i.extended.status || '')));
    }

    if (filter.active !== undefined) {
      const activeVal = filter.active === 'true';
      items = items.filter((i) => i.active === activeVal);
    }

    if (filter.reviewed === 'false') {
      items = items.filter((i) => !i.reviewed);
    } else if (filter.reviewed === 'true') {
      items = items.filter((i) => !!i.reviewed);
    }

    // Pagination
    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const total = items.length;
    const paginated = items.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    res.json({ items: paginated, total, page: pageNum, limit: limitNum });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// POST /api/v1/documents/:prefix/items
router.post('/:prefix/items', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.addItem(req.params.prefix, req.body);
    if (!result.ok) return res.status(500).json({ error: result.error });
    sseManager.broadcast('item_created', { uid: result.data?.uid, prefix: req.params.prefix });
    res.status(201).json(result.data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
