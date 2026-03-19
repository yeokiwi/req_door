import { Router, Request, Response } from 'express';
import { sseManager } from '../services/sseManager.js';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// GET /api/v1/events
router.get('/', (req: Request, res: Response) => {
  const clientId = (req.query.clientId as string) || uuidv4();
  sseManager.addClient(clientId, res);

  // Send initial client ID
  res.write(`event: connected\ndata: ${JSON.stringify({ clientId })}\n\n`);
});

export default router;
