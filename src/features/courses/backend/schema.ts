import { z } from 'zod';

export const CourseListQuerySchema = z.object({
  search: z.string().optional(),
  categoryId: z.string().uuid().optional(),
  difficultyId: z.string().uuid().optional(),
  sort: z.enum(['latest', 'popular']).default('latest'),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export type CourseListQuery = z.infer<typeof CourseListQuerySchema>;

export const CourseInstructorSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
});

export const CourseCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
});

export const CourseDifficultySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  level: z.number().int(),
});

export const CourseItemSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  instructor: CourseInstructorSchema,
  category: CourseCategorySchema,
  difficulty: CourseDifficultySchema,
  enrollmentsCount: z.number().int().min(0),
  status: z.literal('published'),
  createdAt: z.string(),
});

export const CourseListResponseSchema = z.object({
  courses: z.array(CourseItemSchema),
  total: z.number().int().min(0),
  limit: z.number().int().min(1),
  offset: z.number().int().min(0),
});

export type CourseListResponse = z.infer<typeof CourseListResponseSchema>;

export const CourseDetailResponseSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  curriculum: z.string().nullable(),
  instructor: CourseInstructorSchema,
  category: CourseCategorySchema,
  difficulty: CourseDifficultySchema,
  enrollmentsCount: z.number().int().min(0),
  status: z.literal('published'),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type CourseDetailResponse = z.infer<typeof CourseDetailResponseSchema>;

export const EnrollResponseSchema = z.object({
  enrolled: z.boolean(),
  courseId: z.string().uuid(),
  enrolledAt: z.string(),
});

export type EnrollResponse = z.infer<typeof EnrollResponseSchema>;

export const EnrollmentStatusResponseSchema = z.object({
  enrolled: z.boolean(),
  enrolledAt: z.string().nullable(),
  cancelledAt: z.string().nullable(),
});

export type EnrollmentStatusResponse = z.infer<
  typeof EnrollmentStatusResponseSchema
>;

export const CourseRowSchema = z.object({
  id: z.string().uuid(),
  instructor_id: z.string().uuid(),
  category_id: z.string().uuid(),
  difficulty_id: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  curriculum: z.string().nullable(),
  enrollments_count: z.number().int().min(0),
  status: z.enum(['draft', 'published', 'archived']),
  created_at: z.string(),
  updated_at: z.string(),
});

export type CourseRow = z.infer<typeof CourseRowSchema>;
