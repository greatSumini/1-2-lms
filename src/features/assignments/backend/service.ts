import type { SupabaseClient } from '@supabase/supabase-js';
import type { HandlerResult } from '@/backend/http/response';
import { success, failure } from '@/backend/http/response';
import { assignmentsErrorCodes, type AssignmentsServiceError } from './error';
import type {
  AssignmentListResponse,
  AssignmentDetailResponse,
  AssignmentItem,
} from './schema';

/**
 * 헬퍼: 학습자가 특정 코스에 수강 등록되어 있는지 확인
 */
const checkEnrollment = async (
  supabase: SupabaseClient,
  learnerId: string,
  courseId: string,
): Promise<boolean> => {
  const { data, error } = await supabase
    .from('enrollments')
    .select('id')
    .eq('learner_id', learnerId)
    .eq('course_id', courseId)
    .is('cancelled_at', null)
    .maybeSingle();

  if (error || !data) {
    return false;
  }

  return true;
};

/**
 * 헬퍼: 제출 가능 여부 계산
 */
export const calculateCanSubmit = (
  assignment: {
    status: string;
    due_date: string;
    allow_late: boolean;
    allow_resubmit: boolean;
  },
  submission: { status: string } | null,
  now: Date,
): boolean => {
  // 1. 과제가 closed 상태
  if (assignment.status === 'closed') {
    return false;
  }

  // 2. 과제가 published 상태가 아님
  if (assignment.status !== 'published') {
    return false;
  }

  // 3. 마감일 지남 & 지각 불허
  const isPastDue = new Date(assignment.due_date) < now;
  if (isPastDue && !assignment.allow_late) {
    return false;
  }

  // 4. 제출 이력이 없으면 제출 가능
  if (!submission) {
    return true;
  }

  // 5. 재제출 요청된 경우
  if (submission.status === 'resubmission_required') {
    if (!assignment.allow_resubmit) {
      return false;
    }
    // 재제출도 마감일 제약 적용
    if (isPastDue && !assignment.allow_late) {
      return false;
    }
    return true;
  }

  // 6. 이미 제출됨 또는 채점됨
  if (submission.status === 'submitted' || submission.status === 'graded') {
    return false;
  }

  return false;
};

/**
 * 특정 코스의 과제 목록 조회 (학습자용)
 */
export const getCourseAssignments = async (
  supabase: SupabaseClient,
  learnerId: string,
  courseId: string,
): Promise<HandlerResult<AssignmentListResponse, AssignmentsServiceError>> => {
  try {
    // 1. 수강 등록 확인
    const isEnrolled = await checkEnrollment(supabase, learnerId, courseId);
    if (!isEnrolled) {
      return failure(
        403,
        assignmentsErrorCodes.notEnrolled,
        '수강 중인 코스가 아닙니다.',
      );
    }

    // 2. 코스 정보 조회
    const { data: course, error: courseError } = await supabase
      .from('courses')
      .select('id, title')
      .eq('id', courseId)
      .single();

    if (courseError || !course) {
      return failure(
        404,
        assignmentsErrorCodes.invalidRequest,
        '코스를 찾을 수 없습니다.',
      );
    }

    // 3. 과제 목록 조회 (LEFT JOIN submissions)
    const { data: assignmentsData, error: assignmentsError } = await supabase
      .from('assignments')
      .select(
        `
        id,
        title,
        due_date,
        weight,
        status,
        submissions!left(
          id,
          status,
          submitted_at,
          is_late,
          score
        )
      `,
      )
      .eq('course_id', courseId)
      .in('status', ['published', 'closed'])
      .order('due_date', { ascending: true });

    if (assignmentsError) {
      return failure(
        500,
        assignmentsErrorCodes.invalidRequest,
        assignmentsError.message,
      );
    }

    // 4. 응답 데이터 매핑
    const assignments: AssignmentItem[] = (assignmentsData || []).map(
      (row: any) => {
        const submissions = row.submissions || [];
        const userSubmission = submissions.find(
          (s: any) => s !== null,
        );

        let submissionStatus: 'not_submitted' | 'submitted' | 'graded' | 'resubmission_required' = 'not_submitted';
        if (userSubmission) {
          submissionStatus = userSubmission.status;
        }

        return {
          id: row.id,
          title: row.title,
          dueDate: row.due_date,
          weight: row.weight,
          status: row.status,
          submissionStatus,
          submittedAt: userSubmission?.submitted_at || null,
          isLate: userSubmission?.is_late || null,
          score: userSubmission?.score || null,
        };
      },
    );

    return success({
      assignments,
      courseId: course.id,
      courseTitle: course.title,
    });
  } catch (err) {
    return failure(
      500,
      assignmentsErrorCodes.invalidRequest,
      err instanceof Error ? err.message : 'Unknown error',
    );
  }
};

/**
 * 특정 과제의 상세 정보 조회 (학습자용)
 */
export const getAssignmentDetail = async (
  supabase: SupabaseClient,
  learnerId: string,
  assignmentId: string,
): Promise<HandlerResult<AssignmentDetailResponse, AssignmentsServiceError>> => {
  try {
    // 1. 과제 정보 조회 (JOIN courses, LEFT JOIN submissions)
    const { data: assignmentData, error: assignmentError } = await supabase
      .from('assignments')
      .select(
        `
        id,
        course_id,
        title,
        description,
        due_date,
        weight,
        allow_late,
        allow_resubmit,
        status,
        created_at,
        courses!inner(
          id,
          title
        ),
        submissions!left(
          id,
          submission_text,
          submission_link,
          submitted_at,
          is_late,
          score,
          feedback,
          status,
          graded_at,
          learner_id
        )
      `,
      )
      .eq('id', assignmentId)
      .single();

    if (assignmentError || !assignmentData) {
      return failure(
        404,
        assignmentsErrorCodes.assignmentNotFound,
        '과제를 찾을 수 없습니다.',
      );
    }

    // 2. 과제 상태 확인 (draft는 거부)
    if (assignmentData.status === 'draft') {
      return failure(
        404,
        assignmentsErrorCodes.assignmentNotPublished,
        '과제를 찾을 수 없습니다.',
      );
    }

    // 3. 수강 등록 확인
    const isEnrolled = await checkEnrollment(
      supabase,
      learnerId,
      assignmentData.course_id,
    );
    if (!isEnrolled) {
      return failure(
        403,
        assignmentsErrorCodes.notEnrolled,
        '수강 중인 코스가 아닙니다.',
      );
    }

    // 4. 제출 이력 필터링 (현재 학습자의 제출만)
    const submissions = (assignmentData.submissions || []).filter(
      (s: any) => s && s.learner_id === learnerId,
    );
    const userSubmission = submissions.length > 0 ? submissions[0] : null;

    // 5. 제출 가능 여부 계산
    const canSubmit = calculateCanSubmit(
      {
        status: assignmentData.status,
        due_date: assignmentData.due_date,
        allow_late: assignmentData.allow_late,
        allow_resubmit: assignmentData.allow_resubmit,
      },
      userSubmission,
      new Date(),
    );

    // 6. 응답 데이터 구성
    const response: AssignmentDetailResponse = {
      id: assignmentData.id,
      courseId: assignmentData.course_id,
      courseTitle: (assignmentData.courses as any)?.title || '',
      title: assignmentData.title,
      description: assignmentData.description,
      dueDate: assignmentData.due_date,
      weight: assignmentData.weight,
      allowLate: assignmentData.allow_late,
      allowResubmit: assignmentData.allow_resubmit,
      status: assignmentData.status as 'published' | 'closed',
      createdAt: assignmentData.created_at,
      submission: userSubmission
        ? {
            id: userSubmission.id,
            submissionText: userSubmission.submission_text,
            submissionLink: userSubmission.submission_link,
            submittedAt: userSubmission.submitted_at,
            isLate: userSubmission.is_late,
            score: userSubmission.score,
            feedback: userSubmission.feedback,
            status: userSubmission.status,
            gradedAt: userSubmission.graded_at,
          }
        : null,
      canSubmit,
    };

    return success(response);
  } catch (err) {
    return failure(
      500,
      assignmentsErrorCodes.invalidRequest,
      err instanceof Error ? err.message : 'Unknown error',
    );
  }
};
