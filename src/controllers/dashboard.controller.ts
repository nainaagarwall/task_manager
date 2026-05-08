import { Request, Response } from 'express';
import * as dashboardService from '../services/dashboard.service';

export async function handleGetDashboard(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const dashboard = await dashboardService.getUserDashboard(req.user.id);
  res.status(200).json(dashboard);
}
