import { Response } from 'express';
import { prisma } from '../config/database';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';

export const listNotifications = async (req: AuthenticatedRequest, res: Response) => {
  const notifications = await prisma.notification.findMany({
    where: {
      companyId: req.user!.companyId,
      OR: [{ userId: null }, { userId: req.user!.id }],
    },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  return res.json({ success: true, unreadCount, notifications });
};

export const markAllRead = async (req: AuthenticatedRequest, res: Response) => {
  await prisma.notification.updateMany({
    where: {
      companyId: req.user!.companyId,
      isRead: false,
    },
    data: { isRead: true },
  });
  return res.json({ success: true });
};
