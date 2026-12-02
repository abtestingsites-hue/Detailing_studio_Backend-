import { Router, Request, Response } from 'express';
import { PortalService } from '../services/portalService';

const router = Router();

// GET customer live project portal by tracking token (Public)
router.get('/track/:token', async (req: Request, res: Response) => {
  try {
    const { token } = req.params;
    const portalData = await PortalService.getPortalData(token);
    return res.json(portalData);
  } catch (err: any) {
    return res.status(404).json({ error: err.message });
  }
});

// POST customer approval for extra work recommendation
router.post('/track/:token/approve-update', async (req: Request, res: Response) => {
  try {
    const { token } = req.params;
    const { updateId, customerComment } = req.body;

    const updated = await PortalService.approveUpdate(token, updateId, customerComment);
    return res.json({ success: true, update: updated });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

export default router;
