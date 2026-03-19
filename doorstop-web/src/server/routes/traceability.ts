import { Router, Request, Response } from 'express';
import { getBridge } from '../services/doorstopBridge.js';

const router = Router();

// GET /api/v1/traceability
router.get('/', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const docsResult = await bridge.listDocuments();
    if (!docsResult.ok) return res.status(500).json({ error: docsResult.error });

    const docs = docsResult.data || [];
    const matrix: Record<string, unknown> = {};

    // Build parent→child relationships
    for (const doc of docs) {
      if (doc.parent) {
        const childItems = await bridge.getItems(doc.prefix);
        if (!childItems.ok) continue;

        const parentItems = await bridge.getItems(doc.parent);
        if (!parentItems.ok) continue;

        const parentUids = new Set((parentItems.data || []).map((i) => i.uid));
        const key = `${doc.parent}→${doc.prefix}`;

        matrix[key] = {
          parent: doc.parent,
          child: doc.prefix,
          rows: (childItems.data || []).map((item) => ({
            uid: item.uid,
            header: item.header,
            links: item.links.map((l) => ({
              uid: l.uid,
              stamp: l.stamp,
              inParent: parentUids.has(l.uid),
            })),
          })),
          parentItems: (parentItems.data || []).map((p) => ({
            uid: p.uid,
            header: p.header,
          })),
        };
      }
    }

    res.json(matrix);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/traceability/:parentPrefix/:childPrefix
router.get('/:parentPrefix/:childPrefix', async (req: Request, res: Response) => {
  try {
    const { parentPrefix, childPrefix } = req.params;
    const bridge = getBridge();

    const [parentResult, childResult] = await Promise.all([
      bridge.getItems(parentPrefix),
      bridge.getItems(childPrefix),
    ]);

    if (!parentResult.ok) return res.status(500).json({ error: parentResult.error });
    if (!childResult.ok) return res.status(500).json({ error: childResult.error });

    const parentItems = parentResult.data || [];
    const childItems = childResult.data || [];
    const parentUids = new Set(parentItems.map((p) => p.uid));

    // Build coverage stats
    const coveredParents = new Set<string>();
    const linkedChildren: string[] = [];
    const orphanChildren: string[] = [];

    const rows = childItems.map((child) => {
      const parentLinks = child.links.filter((l) => parentUids.has(l.uid));
      parentLinks.forEach((l) => coveredParents.add(l.uid));

      if (parentLinks.length > 0) {
        linkedChildren.push(child.uid);
      } else {
        orphanChildren.push(child.uid);
      }

      return {
        uid: child.uid,
        header: child.header,
        links: parentLinks.map((l) => ({
          uid: l.uid,
          stamp: l.stamp,
          reviewed: !!l.stamp,
        })),
      };
    });

    const uncoveredParents = parentItems.filter((p) => !coveredParents.has(p.uid));

    res.json({
      parentPrefix,
      childPrefix,
      parentItems: parentItems.map((p) => ({ uid: p.uid, header: p.header })),
      rows,
      stats: {
        parentTotal: parentItems.length,
        parentCovered: coveredParents.size,
        parentUncovered: uncoveredParents.length,
        childTotal: childItems.length,
        childLinked: linkedChildren.length,
        childOrphans: orphanChildren.length,
        coveragePercent: parentItems.length > 0
          ? Math.round((coveredParents.size / parentItems.length) * 1000) / 10
          : 0,
      },
    });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/coverage/:prefix
router.get('/coverage/:prefix', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.getItems(req.params.prefix);
    if (!result.ok) return res.status(500).json({ error: result.error });

    const items = result.data || [];
    const reviewed = items.filter((i) => !!i.reviewed).length;
    const linked = items.filter((i) => i.links.length > 0).length;
    const suspect = items.filter((i) => i.links.some((l) => !l.stamp)).length;

    res.json({
      prefix: req.params.prefix,
      total: items.length,
      reviewed,
      unreviewed: items.length - reviewed,
      linked,
      unlinked: items.length - linked,
      suspect,
      reviewPercent: items.length > 0 ? Math.round((reviewed / items.length) * 1000) / 10 : 0,
    });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/v1/tree
router.get('/tree', async (req: Request, res: Response) => {
  try {
    const bridge = getBridge();
    const result = await bridge.getTree();
    if (!result.ok) return res.status(500).json({ error: result.error });
    res.json(result.data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
