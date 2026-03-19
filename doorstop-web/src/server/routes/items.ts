import { Router, Request, Response } from 'express';
import { getBridge } from '../services/doorstopBridge.js';
import { sseManager } from '../services/sseManager.js';
import { logAudit } from '../services/auditService.js';

const router = Router();

// GET /api/v1/items/:uid
router.get('/:uid', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.getItem(req.params.uid);
    if (!result.ok) return res.status(404).json({ error: result.error });
    res.json(result.data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// PUT /api/v1/items/:uid
router.put('/:uid', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.editItem(req.params.uid, req.body);
    if (!result.ok) return res.status(500).json({ error: result.error });

    const username = (req.user as { username?: string })?.username || 'anonymous';
    logAudit(username, 'update', req.params.uid, req.body);
    sseManager.broadcast('item_updated', {
      uid: req.params.uid,
      fields: Object.keys(req.body),
      user: username,
      timestamp: new Date().toISOString(),
    });

    res.json(result.data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// DELETE /api/v1/items/:uid
router.delete('/:uid', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.deleteItem(req.params.uid);
    if (!result.ok) return res.status(500).json({ error: result.error });

    const username = (req.user as { username?: string })?.username || 'anonymous';
    logAudit(username, 'delete', req.params.uid);
    sseManager.broadcast('item_deleted', { uid: req.params.uid, user: username });

    res.json(result.data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// POST /api/v1/items/:uid/review
router.post('/:uid/review', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.reviewItem(req.params.uid);
    if (!result.ok) return res.status(500).json({ error: result.error });

    const username = (req.user as { username?: string })?.username || 'anonymous';
    logAudit(username, 'review', req.params.uid);
    sseManager.broadcast('item_reviewed', { uid: req.params.uid, user: username });

    res.json(result.data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// PUT /api/v1/items/:uid/level
router.put('/:uid/level', async (req: Request, res: Response) => {
  try {
    const { level } = req.body;
    if (!level) return res.status(400).json({ error: 'level is required' });
    const bridge = getBridge();
    const result = await bridge.editItem(req.params.uid, { level });
    if (!result.ok) return res.status(500).json({ error: result.error });
    res.json(result.data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// POST /api/v1/items/batch
router.post('/batch', async (req: Request, res: Response) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items)) return res.status(400).json({ error: 'items array required' });

    const bridge = getBridge();
    const results = [];
    for (const item of items) {
      const result = await bridge.editItem(item.uid, item);
      results.push(result);
    }

    res.json({ results });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/items/:uid/links
router.get('/:uid/links', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.getItem(req.params.uid);
    if (!result.ok) return res.status(404).json({ error: result.error });
    res.json(result.data?.links || []);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/items/:uid/rlinks (reverse links)
router.get('/:uid/rlinks', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const uid = req.params.uid;

    // Find all items that link to this uid
    const docsResult = await bridge.listDocuments();
    if (!docsResult.ok) return res.status(500).json({ error: docsResult.error });

    const rlinks: Array<{ uid: string; prefix: string; header: string }> = [];

    for (const doc of docsResult.data || []) {
      const itemsResult = await bridge.getItems(doc.prefix);
      if (!itemsResult.ok) continue;
      for (const item of itemsResult.data || []) {
        if (item.links.some((l) => l.uid === uid)) {
          rlinks.push({ uid: item.uid, prefix: doc.prefix, header: item.header });
        }
      }
    }

    res.json(rlinks);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// POST /api/v1/items/:uid/links
router.post('/:uid/links', async (req: Request, res: Response) => {
  try {
    const { parentUid } = req.body;
    if (!parentUid) return res.status(400).json({ error: 'parentUid is required' });

    const bridge = getBridge();
    const result = await bridge.linkItems(req.params.uid, parentUid);
    if (!result.ok) return res.status(500).json({ error: result.error });

    const username = (req.user as { username?: string })?.username || 'anonymous';
    logAudit(username, 'link', req.params.uid, { parent: parentUid });
    sseManager.broadcast('item_linked', { child: req.params.uid, parent: parentUid, user: username });

    res.status(201).json(result.data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// DELETE /api/v1/items/:uid/links/:parentUid
router.delete('/:uid/links/:parentUid', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.unlinkItems(req.params.uid, req.params.parentUid);
    if (!result.ok) return res.status(500).json({ error: result.error });

    const username = (req.user as { username?: string })?.username || 'anonymous';
    logAudit(username, 'unlink', req.params.uid, { parent: req.params.parentUid });
    sseManager.broadcast('item_unlinked', { child: req.params.uid, parent: req.params.parentUid, user: username });

    res.json(result.data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/items/:uid/issues
router.get('/:uid/issues', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.validate();
    if (!result.ok) return res.status(500).json({ error: result.error });

    const uid = req.params.uid;
    const issues = (result.data?.issues || []).filter((issue) => issue.includes(uid));
    res.json({ uid, issues });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
