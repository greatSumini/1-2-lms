'use client';

import { LearnerDashboardSummary } from '@/features/dashboard/components/learner-dashboard-summary';

export default function DashboardPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">학습 대시보드</h1>
      <LearnerDashboardSummary />
    </div>
  );
}
