'use client';

import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCreateAssignment } from '@/features/assignments/hooks/useCreateAssignment';
import { AssignmentForm } from '@/features/assignments/components/assignment-form';
import type { CreateAssignmentRequest } from '@/features/assignments/lib/dto';

// TODO: Replace with actual courses data from API
const mockCourses = [
  { id: '1', title: 'Introduction to Programming' },
  { id: '2', title: 'Web Development Basics' },
  { id: '3', title: 'Database Design' },
];

export default function CreateAssignmentPage() {
  const router = useRouter();
  const createMutation = useCreateAssignment();

  const handleSubmit = (data: CreateAssignmentRequest) => {
    const dueDateISO = new Date(data.dueDate).toISOString();
    createMutation.mutate(
      { ...data, dueDate: dueDateISO },
      {
        onSuccess: (response) => {
          if (response.weightWarning) {
            alert(response.weightWarning);
          }
        },
        onError: (error) => {
          alert(error.message);
        },
      },
    );
  };

  return (
    <div className="container mx-auto py-8 max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">새 과제 만들기</CardTitle>
        </CardHeader>
        <CardContent>
          <AssignmentForm
            courses={mockCourses}
            onSubmit={handleSubmit}
            isSubmitting={createMutation.isPending}
          />
        </CardContent>
      </Card>
    </div>
  );
}
