'use client';

import { CourseForm } from '@/features/courses/components/course-form';

export default function CreateCoursePage() {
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

  return (
    <div className="container mx-auto max-w-2xl py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">코스 생성</h1>
        <p className="text-muted-foreground mt-2">
          새로운 코스를 생성합니다. 생성 후 과제를 추가할 수 있습니다.
        </p>
      </div>
      <CourseForm
        mode="create"
        categories={mockCategories}
        difficulties={mockDifficulties}
      />
    </div>
  );
}
