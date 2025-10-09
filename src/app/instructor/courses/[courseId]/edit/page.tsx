'use client';

import { use } from 'react';
import { useInstructorCourseDetail } from '@/features/courses/hooks/useInstructorCourseDetail';
import { CourseForm } from '@/features/courses/components/course-form';
import { CourseActions } from '@/features/courses/components/course-actions';
import { CourseStatusBadge } from '@/features/courses/components/course-status-badge';
import { Skeleton } from '@/components/ui/skeleton';

interface EditCoursePageProps {
  params: Promise<{ courseId: string }>;
}

export default function EditCoursePage({ params }: EditCoursePageProps) {
  const { courseId } = use(params);
  const { data: course, isLoading, error } = useInstructorCourseDetail(courseId);

  // TODO: 실제로는 카테고리/난이도 데이터를 fetch해야 함
  const mockCategories = [
    { id: '550e8400-e29b-41d4-a716-446655440001', name: '프로그래밍' },
    { id: '550e8400-e29b-41d4-a716-446655440002', name: '디자인' },
  ];

  const mockDifficulties = [
    { id: '660e8400-e29b-41d4-a716-446655440001', name: '초급', level: 1 },
    { id: '660e8400-e29b-41d4-a716-446655440002', name: '중급', level: 2 },
    { id: '660e8400-e29b-41d4-a716-446655440003', name: '고급', level: 3 },
  ];

  if (isLoading) {
    return (
      <div className="container mx-auto max-w-2xl py-8">
        <Skeleton className="h-10 w-64 mb-2" />
        <Skeleton className="h-4 w-96 mb-8" />
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="container mx-auto max-w-2xl py-8">
        <div className="text-center">
          <p className="text-destructive">
            {error?.message || '코스를 불러올 수 없습니다.'}
          </p>
        </div>
      </div>
    );
  }

  const defaultValues = {
    title: course.title,
    description: course.description,
    categoryId: course.category.id,
    difficultyId: course.difficulty.id,
    curriculum: course.curriculum || '',
  };

  return (
    <div className="container mx-auto max-w-2xl py-8">
      <div className="mb-8">
        <div className="flex items-center gap-4 mb-2">
          <h1 className="text-3xl font-bold">코스 편집</h1>
          <CourseStatusBadge status={course.status as 'draft' | 'published' | 'archived'} />
        </div>
        <p className="text-muted-foreground">
          코스 정보를 수정하거나 상태를 변경할 수 있습니다.
        </p>
      </div>

      <div className="mb-8">
        <CourseActions
          courseId={courseId}
          status={course.status as 'draft' | 'published' | 'archived'}
        />
      </div>

      <CourseForm
        mode="edit"
        courseId={courseId}
        defaultValues={defaultValues}
        categories={mockCategories}
        difficulties={mockDifficulties}
      />
    </div>
  );
}
