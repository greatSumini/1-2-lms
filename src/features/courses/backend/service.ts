import type { SupabaseClient } from '@supabase/supabase-js';
import type { HandlerResult } from '@/backend/http/response';
import { success, failure } from '@/backend/http/response';
import { coursesErrorCodes, type CoursesServiceError } from './error';
import type {
  CourseListQuery,
  CourseListResponse,
  CourseDetailResponse,
  EnrollResponse,
  EnrollmentStatusResponse,
} from './schema';

type CourseRowJoined = {
  id: string;
  title: string;
  description: string;
  curriculum: string | null;
  enrollments_count: number;
  status: string;
  created_at: string;
  updated_at: string;
  instructor_id: string;
  instructor_name: string;
  category_id: string;
  category_name: string;
  difficulty_id: string;
  difficulty_name: string;
  difficulty_level: number;
};

export const getCourses = async (
  supabase: SupabaseClient,
  query: CourseListQuery,
): Promise<HandlerResult<CourseListResponse, CoursesServiceError>> => {
  try {
    let queryBuilder = supabase
      .from('courses')
      .select(
        `
        id,
        title,
        description,
        enrollments_count,
        status,
        created_at,
        instructor_id,
        profiles!courses_instructor_id_fkey(name),
        category_id,
        categories(name),
        difficulty_id,
        difficulty_levels(name, level)
      `,
        { count: 'exact' },
      )
      .eq('status', 'published');

    if (query.search) {
      queryBuilder = queryBuilder.or(
        `title.ilike.%${query.search}%,description.ilike.%${query.search}%`,
      );
    }

    if (query.categoryId) {
      queryBuilder = queryBuilder.eq('category_id', query.categoryId);
    }

    if (query.difficultyId) {
      queryBuilder = queryBuilder.eq('difficulty_id', query.difficultyId);
    }

    if (query.sort === 'popular') {
      queryBuilder = queryBuilder.order('enrollments_count', {
        ascending: false,
      });
    } else {
      queryBuilder = queryBuilder.order('created_at', { ascending: false });
    }

    queryBuilder = queryBuilder.range(
      query.offset,
      query.offset + query.limit - 1,
    );

    const { data, error, count } = await queryBuilder;

    if (error) {
      return failure(500, coursesErrorCodes.invalidRequest, error.message);
    }

    const courses = (data || []).map((row: any) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      instructor: {
        id: row.instructor_id,
        name: row.profiles?.name || '',
      },
      category: {
        id: row.category_id,
        name: row.categories?.name || '',
      },
      difficulty: {
        id: row.difficulty_id,
        name: row.difficulty_levels?.name || '',
        level: row.difficulty_levels?.level || 0,
      },
      enrollmentsCount: row.enrollments_count,
      status: 'published' as const,
      createdAt: row.created_at,
    }));

    return success({
      courses,
      total: count || 0,
      limit: query.limit,
      offset: query.offset,
    });
  } catch (err) {
    return failure(
      500,
      coursesErrorCodes.invalidRequest,
      err instanceof Error ? err.message : 'Unknown error',
    );
  }
};

export const getCourseDetail = async (
  supabase: SupabaseClient,
  courseId: string,
): Promise<HandlerResult<CourseDetailResponse, CoursesServiceError>> => {
  try {
    const { data, error } = await supabase
      .from('courses')
      .select(
        `
        id,
        title,
        description,
        curriculum,
        enrollments_count,
        status,
        created_at,
        updated_at,
        instructor_id,
        profiles!courses_instructor_id_fkey(name),
        category_id,
        categories(name),
        difficulty_id,
        difficulty_levels(name, level)
      `,
      )
      .eq('id', courseId)
      .eq('status', 'published')
      .single();

    if (error || !data) {
      return failure(404, coursesErrorCodes.courseNotFound, '코스를 찾을 수 없습니다.');
    }

    if (data.status !== 'published') {
      return failure(
        400,
        coursesErrorCodes.courseNotPublished,
        '이 코스는 공개되지 않았습니다.',
      );
    }

    const course: CourseDetailResponse = {
      id: data.id,
      title: data.title,
      description: data.description,
      curriculum: data.curriculum,
      instructor: {
        id: data.instructor_id,
        name: (data.profiles as any)?.name || '',
      },
      category: {
        id: data.category_id,
        name: (data.categories as any)?.name || '',
      },
      difficulty: {
        id: data.difficulty_id,
        name: (data.difficulty_levels as any)?.name || '',
        level: (data.difficulty_levels as any)?.level || 0,
      },
      enrollmentsCount: data.enrollments_count,
      status: 'published' as const,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };

    return success(course);
  } catch (err) {
    return failure(
      500,
      coursesErrorCodes.invalidRequest,
      err instanceof Error ? err.message : 'Unknown error',
    );
  }
};

export const enrollCourse = async (
  supabase: SupabaseClient,
  learnerId: string,
  courseId: string,
): Promise<HandlerResult<EnrollResponse, CoursesServiceError>> => {
  try {
    const { data: course, error: courseError } = await supabase
      .from('courses')
      .select('id, status')
      .eq('id', courseId)
      .single();

    if (courseError || !course) {
      return failure(404, coursesErrorCodes.courseNotFound, '코스를 찾을 수 없습니다.');
    }

    if (course.status !== 'published') {
      return failure(
        400,
        coursesErrorCodes.courseNotPublished,
        '이 코스는 더 이상 신청할 수 없습니다.',
      );
    }

    const { data: existingEnrollment, error: checkError } = await supabase
      .from('enrollments')
      .select('id, cancelled_at')
      .eq('learner_id', learnerId)
      .eq('course_id', courseId)
      .maybeSingle();

    if (checkError) {
      return failure(
        500,
        coursesErrorCodes.enrollmentFailed,
        checkError.message,
      );
    }

    if (existingEnrollment && !existingEnrollment.cancelled_at) {
      return failure(
        409,
        coursesErrorCodes.alreadyEnrolled,
        '이미 수강 중인 코스입니다.',
      );
    }

    const enrolledAt = new Date().toISOString();

    const { data: enrollment, error: enrollError } = await supabase
      .from('enrollments')
      .insert({
        learner_id: learnerId,
        course_id: courseId,
        enrolled_at: enrolledAt,
      })
      .select('enrolled_at')
      .single();

    if (enrollError) {
      return failure(
        500,
        coursesErrorCodes.enrollmentFailed,
        enrollError.message,
      );
    }

    // enrollments_count 업데이트: 조회 → 계산 → 업데이트 패턴 적용
    type CountRow = { enrollments_count: number | null };
    const {
      data: beforeCountRow,
      error: beforeCountError,
    } = await supabase
      .from('courses')
      .select('enrollments_count')
      .eq('id', courseId)
      .single();

    if (beforeCountError || !beforeCountRow) {
      return failure(
        500,
        coursesErrorCodes.enrollmentFailed,
        beforeCountError?.message ?? '카운터 조회에 실패했습니다.',
      );
    }

    const current = (
      (beforeCountRow as unknown as CountRow).enrollments_count ?? 0
    ) as number;
    const next = current + 1;

    const { error: updateError } = await supabase
      .from('courses')
      .update({ enrollments_count: next })
      .eq('id', courseId);

    if (updateError) {
      return failure(
        500,
        coursesErrorCodes.enrollmentFailed,
        updateError.message,
      );
    }

    return success(
      {
        enrolled: true,
        courseId,
        enrolledAt: enrollment.enrolled_at,
      },
      201,
    );
  } catch (err) {
    return failure(
      500,
      coursesErrorCodes.enrollmentFailed,
      err instanceof Error ? err.message : 'Unknown error',
    );
  }
};

export const unenrollCourse = async (
  supabase: SupabaseClient,
  learnerId: string,
  courseId: string,
): Promise<HandlerResult<void, CoursesServiceError>> => {
  try {
    const { data: enrollment, error: checkError } = await supabase
      .from('enrollments')
      .select('id, cancelled_at')
      .eq('learner_id', learnerId)
      .eq('course_id', courseId)
      .is('cancelled_at', null)
      .maybeSingle();

    if (checkError) {
      return failure(
        500,
        coursesErrorCodes.unenrollmentFailed,
        checkError.message,
      );
    }

    if (!enrollment) {
      return failure(
        400,
        coursesErrorCodes.notEnrolled,
        '수강 중인 코스가 아닙니다.',
      );
    }

    const { error: updateError } = await supabase
      .from('enrollments')
      .update({
        cancelled_at: new Date().toISOString(),
      })
      .eq('id', enrollment.id);

    if (updateError) {
      return failure(
        500,
        coursesErrorCodes.unenrollmentFailed,
        updateError.message,
      );
    }

    // enrollments_count 감소: 조회 → 계산 → 업데이트 패턴 적용
    type CountRow = { enrollments_count: number | null };
    const {
      data: beforeCountRow,
      error: beforeCountError,
    } = await supabase
      .from('courses')
      .select('enrollments_count')
      .eq('id', courseId)
      .single();

    if (beforeCountError || !beforeCountRow) {
      return failure(
        500,
        coursesErrorCodes.unenrollmentFailed,
        beforeCountError?.message ?? '카운터 조회에 실패했습니다.',
      );
    }

    const current = (
      (beforeCountRow as unknown as CountRow).enrollments_count ?? 0
    ) as number;
    const next = Math.max(0, current - 1);

    const { error: decrementError } = await supabase
      .from('courses')
      .update({ enrollments_count: next })
      .eq('id', courseId);

    if (decrementError) {
      return failure(
        500,
        coursesErrorCodes.unenrollmentFailed,
        decrementError.message,
      );
    }

    return success(undefined);
  } catch (err) {
    return failure(
      500,
      coursesErrorCodes.unenrollmentFailed,
      err instanceof Error ? err.message : 'Unknown error',
    );
  }
};

export const getEnrollmentStatus = async (
  supabase: SupabaseClient,
  learnerId: string,
  courseId: string,
): Promise<HandlerResult<EnrollmentStatusResponse, CoursesServiceError>> => {
  try {
    const { data, error } = await supabase
      .from('enrollments')
      .select('enrolled_at, cancelled_at')
      .eq('learner_id', learnerId)
      .eq('course_id', courseId)
      .maybeSingle();

    if (error) {
      return failure(500, coursesErrorCodes.invalidRequest, error.message);
    }

    if (!data) {
      return success({
        enrolled: false,
        enrolledAt: null,
        cancelledAt: null,
      });
    }

    return success({
      enrolled: !data.cancelled_at,
      enrolledAt: data.enrolled_at,
      cancelledAt: data.cancelled_at,
    });
  } catch (err) {
    return failure(
      500,
      coursesErrorCodes.invalidRequest,
      err instanceof Error ? err.message : 'Unknown error',
    );
  }
};
