export const assignmentsErrorCodes = {
  invalidRequest: 'ASSIGNMENTS_INVALID_REQUEST',
  assignmentNotFound: 'ASSIGNMENTS_NOT_FOUND',
  assignmentNotPublished: 'ASSIGNMENTS_NOT_PUBLISHED',
  notEnrolled: 'ASSIGNMENTS_NOT_ENROLLED',
  unauthorized: 'ASSIGNMENTS_UNAUTHORIZED',

  // 제출 관련 에러 코드
  submissionNotAllowed: 'ASSIGNMENTS_SUBMISSION_NOT_ALLOWED',
  assignmentClosed: 'ASSIGNMENTS_CLOSED',
  pastDueNotAllowed: 'ASSIGNMENTS_PAST_DUE_NOT_ALLOWED',
  alreadySubmitted: 'ASSIGNMENTS_ALREADY_SUBMITTED',
  resubmitNotAllowed: 'ASSIGNMENTS_RESUBMIT_NOT_ALLOWED',
  invalidUrl: 'ASSIGNMENTS_INVALID_URL',
  submissionTextRequired: 'ASSIGNMENTS_SUBMISSION_TEXT_REQUIRED',
  submissionNotFound: 'ASSIGNMENTS_SUBMISSION_NOT_FOUND',
} as const;

export type AssignmentsServiceError = (typeof assignmentsErrorCodes)[keyof typeof assignmentsErrorCodes];
