import type { Hono } from 'hono';
import { failure, respond } from '@/backend/http/response';
import {
  getLogger,
  getSupabase,
  type AppEnv,
} from '@/backend/hono/context';
import { getLearnerDashboard } from './service';
import { dashboardErrorCodes } from './error';

export const registerDashboardRoutes = (app: Hono<AppEnv>) => {
  app.get('/api/dashboard/learner', async (c) => {
    const logger = getLogger(c);
    logger.info('Get learner dashboard request received at /api/dashboard/learner');

    const userId = c.req.header('x-user-id');
    if (!userId) {
      return respond(
        c,
        failure(401, dashboardErrorCodes.permissionDenied, '인증이 필요합니다.'),
      );
    }

    const supabase = getSupabase(c);
    const result = await getLearnerDashboard(supabase, userId);

    return respond(c, result);
  });
};
