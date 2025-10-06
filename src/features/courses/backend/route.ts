import type { Hono } from 'hono';
import { failure, respond } from '@/backend/http/response';
import {
  getLogger,
  getSupabase,
  type AppEnv,
} from '@/backend/hono/context';
import { CourseListQuerySchema } from './schema';
import {
  getCourses,
  getCourseDetail,
  enrollCourse,
  unenrollCourse,
  getEnrollmentStatus,
} from './service';
import { coursesErrorCodes } from './error';

export const registerCoursesRoutes = (app: Hono<AppEnv>) => {
  app.get('/api/courses', async (c) => {
    const logger = getLogger(c);
    logger.info('Get courses request received at /api/courses');

    const query = c.req.query();
    const parsedQuery = CourseListQuerySchema.safeParse(query);

    if (!parsedQuery.success) {
      return respond(
        c,
        failure(
          400,
          coursesErrorCodes.invalidRequest,
          '쿼리 파라미터가 올바르지 않습니다.',
          parsedQuery.error.format(),
        ),
      );
    }

    const supabase = getSupabase(c);
    const result = await getCourses(supabase, parsedQuery.data);

    return respond(c, result);
  });

  app.get('/api/courses/:id', async (c) => {
    const logger = getLogger(c);
    const courseId = c.req.param('id');
    logger.info(`Get course detail request received for course ${courseId}`);

    const supabase = getSupabase(c);
    const result = await getCourseDetail(supabase, courseId);

    return respond(c, result);
  });

  app.post('/api/courses/:id/enroll', async (c) => {
    const logger = getLogger(c);
    const courseId = c.req.param('id');
    logger.info(`Enroll request received for course ${courseId}`);

    const userId = c.req.header('x-user-id');
    if (!userId) {
      return respond(
        c,
        failure(401, coursesErrorCodes.unauthorized, '인증이 필요합니다.'),
      );
    }

    const supabase = getSupabase(c);
    const result = await enrollCourse(supabase, userId, courseId);

    return respond(c, result);
  });

  app.delete('/api/courses/:id/enroll', async (c) => {
    const logger = getLogger(c);
    const courseId = c.req.param('id');
    logger.info(`Unenroll request received for course ${courseId}`);

    const userId = c.req.header('x-user-id');
    if (!userId) {
      return respond(
        c,
        failure(401, coursesErrorCodes.unauthorized, '인증이 필요합니다.'),
      );
    }

    const supabase = getSupabase(c);
    const result = await unenrollCourse(supabase, userId, courseId);

    return respond(c, result);
  });

  app.get('/api/courses/:id/enrollment', async (c) => {
    const logger = getLogger(c);
    const courseId = c.req.param('id');
    logger.info(`Get enrollment status request for course ${courseId}`);

    const userId = c.req.header('x-user-id');
    if (!userId) {
      return respond(
        c,
        failure(401, coursesErrorCodes.unauthorized, '인증이 필요합니다.'),
      );
    }

    const supabase = getSupabase(c);
    const result = await getEnrollmentStatus(supabase, userId, courseId);

    return respond(c, result);
  });
};
