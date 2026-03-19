import { Router, Request, Response } from 'express';
import { search } from '../services/searchService.js';

const router = Router();

// GET /api/v1/search
router.get('/', async (req: Request, res: Response) => {
  try {
    const query = {
      q: req.query.q as string,
      prefix: req.query.prefix as string,
      status: req.query.status as string,
      priority: req.query.priority as string,
      type: req.query.type as string,
      active: req.query.active as string,
      reviewed: req.query.reviewed as string,
      links: req.query.links as string,
      page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
      limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 50,
    };

    const results = await search(query);
    res.json(results);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/search/syntax
router.get('/syntax', (req: Request, res: Response) => {
  res.json({
    operators: [
      { syntax: 'plain text', example: 'authentication', description: 'Full-text search across UID, header, text' },
      { syntax: 'PREFIX*', example: 'REQ*', description: 'All items in a document' },
      { syntax: 'EXACT UID', example: 'REQ001', description: 'Navigate directly to item' },
      { syntax: 'field:value', example: 'status:approved', description: 'Filter by extended attribute' },
      { syntax: 'links:none', example: 'links:none', description: 'Items with no parent links' },
      { syntax: 'links:suspect', example: 'links:suspect', description: 'Items with suspect links' },
      { syntax: 'reviewed:false', example: 'reviewed:false', description: 'Unreviewed items' },
      { syntax: '-field:value', example: '-status:deprecated', description: 'Exclude items matching filter' },
    ],
  });
});

export default router;
