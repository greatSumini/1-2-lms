import type { Hono } from 'hono';
import { failure, respond } from '@/backend/http/response';
import {
  getLogger,
  getSupabase,
  type AppEnv,
} from '@/backend/hono/context';
import { getCourseAssignments, getAssignmentDetail, submitAssignment, resubmitAssignment } from './service';
import { assignmentsErrorCodes } from './error';
import { SubmitAssignmentRequestSchema, ResubmitAssignmentRequestSchema } from './schema';

export const registerAssignmentsRoutes = (app: Hono<AppEnv>) => {
  app.get('/api/courses/:courseId/assignments', async (c) => {
    const logger = getLogger(c);
    const courseId = c.req.param('courseId');
    logger.info(`Get course assignments request received for course ${courseId}`);

    const userId = c.req.header('x-user-id');
    if (!userId) {
      return respond(
        c,
        failure(401, assignmentsErrorCodes.unauthorized, '인증이 필요합니다.'),
      );
    }

    const supabase = getSupabase(c);
    const result = await getCourseAssignments(supabase, userId, courseId);

    return respond(c, result);
  });

  app.get('/api/assignments/:assignmentId', async (c) => {
    const logger = getLogger(c);
    const assignmentId = c.req.param('assignmentId');
    logger.info(`Get assignment detail request received for assignment ${assignmentId}`);

    const userId = c.req.header('x-user-id');
    if (!userId) {
      return respond(
        c,
        failure(401, assignmentsErrorCodes.unauthorized, '인증이 필요합니다.'),
      );
    }

    const supabase = getSupabase(c);
    const result = await getAssignmentDetail(supabase, userId, assignmentId);

    return respond(c, result);
  });

  app.post('/api/assignments/:assignmentId/submit', async (c) => {
    const logger = getLogger(c);
    const assignmentId = c.req.param('assignmentId');
    logger.info(`Submit assignment request received for assignment ${assignmentId}`);

    const userId = c.req.header('x-user-id');
    if (!userId) {
      return respond(
        c,
        failure(401, assignmentsErrorCodes.unauthorized, '인증이 필요합니다.'),
      );
    }

    let body;
    try {
      body = await c.req.json();
    } catch {
      return respond(
        c,
        failure(400, assignmentsErrorCodes.invalidRequest, '잘못된 요청입니다.'),
      );
    }

    const parsed = SubmitAssignmentRequestSchema.safeParse(body);
    if (!parsed.success) {
      const errorMessage = parsed.error.errors[0]?.message || '잘못된 요청입니다.';
      return respond(
        c,
        failure(400, assignmentsErrorCodes.invalidRequest, errorMessage),
      );
    }

    const supabase = getSupabase(c);
    const result = await submitAssignment(supabase, userId, assignmentId, parsed.data);

    return respond(c, result);
  });

  app.patch('/api/assignments/:assignmentId/submit', async (c) => {
    const logger = getLogger(c);
    const assignmentId = c.req.param('assignmentId');
    logger.info(`Resubmit assignment request received for assignment ${assignmentId}`);

    const userId = c.req.header('x-user-id');
    if (!userId) {
      return respond(
        c,
        failure(401, assignmentsErrorCodes.unauthorized, '인증이 필요합니다.'),
      );
    }

    let body;
    try {
      body = await c.req.json();
    } catch {
      return respond(
        c,
        failure(400, assignmentsErrorCodes.invalidRequest, '잘못된 요청입니다.'),
      );
    }

    const parsed = ResubmitAssignmentRequestSchema.safeParse(body);
    if (!parsed.success) {
      const errorMessage = parsed.error.errors[0]?.message || '잘못된 요청입니다.';
      return respond(
        c,
        failure(400, assignmentsErrorCodes.invalidRequest, errorMessage),
      );
    }

    const supabase = getSupabase(c);
    const result = await resubmitAssignment(supabase, userId, assignmentId, parsed.data);

    return respond(c, result);
  });
};
