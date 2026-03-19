import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { exportToExcel, exportToCSV } from '../services/exportService.js';
import { importFromExcel } from '../services/importService.js';

const router = Router();
const upload = multer({ dest: '/tmp/doorstop-uploads/' });

// GET /api/v1/export/:prefix
router.get('/:prefix', async (req: Request, res: Response) => {
  try {
    const format = (req.query.format as string) || 'xlsx';
    const prefix = req.params.prefix;

    if (format === 'xlsx') {
      const buffer = await exportToExcel(prefix);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${prefix}-requirements.xlsx"`);
      res.send(buffer);
    } else if (format === 'csv') {
      const csv = await exportToCSV(prefix);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${prefix}-requirements.csv"`);
      res.send(csv);
    } else {
      res.status(400).json({ error: `Unsupported format: ${format}` });
    }
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// POST /api/v1/import/:prefix
router.post('/:prefix', upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const prefix = req.params.prefix;
    const mode = (req.body.mode as 'create' | 'update' | 'skip') || 'create';
    const mapping = req.body.mapping ? JSON.parse(req.body.mapping) : {};
    const clientId = req.headers['x-client-id'] as string | undefined;

    const result = await importFromExcel(req.file.path, { prefix, mode, mapping }, clientId);

    // Clean up temp file
    fs.unlink(req.file.path, () => {});

    res.json(result);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

export default router;
