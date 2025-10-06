export const coursesErrorCodes = {
  invalidRequest: 'COURSES_INVALID_REQUEST',
  courseNotFound: 'COURSES_NOT_FOUND',
  courseNotPublished: 'COURSES_NOT_PUBLISHED',
  alreadyEnrolled: 'COURSES_ALREADY_ENROLLED',
  notEnrolled: 'COURSES_NOT_ENROLLED',
  enrollmentFailed: 'COURSES_ENROLLMENT_FAILED',
  unenrollmentFailed: 'COURSES_UNENROLLMENT_FAILED',
  unauthorized: 'COURSES_UNAUTHORIZED',
} as const;

type CoursesErrorValue =
  (typeof coursesErrorCodes)[keyof typeof coursesErrorCodes];

export type CoursesServiceError = CoursesErrorValue;
