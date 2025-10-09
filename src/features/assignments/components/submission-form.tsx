'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle } from 'lucide-react';

type SubmissionFormProps = {
  assignmentId: string;
};

export const SubmissionForm = ({ assignmentId }: SubmissionFormProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>과제 제출</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            제출 기능은 추후 구현 예정입니다.
          </AlertDescription>
        </Alert>

        <div className="space-y-2">
          <Label htmlFor="submission-text">제출 내용 (필수)</Label>
          <Textarea
            id="submission-text"
            placeholder="과제 내용을 입력하세요..."
            rows={8}
            disabled
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="submission-link">링크 (선택)</Label>
          <Input
            id="submission-link"
            type="url"
            placeholder="https://example.com"
            disabled
          />
        </div>

        <Button disabled className="w-full">
          제출하기
        </Button>
      </CardContent>
    </Card>
  );
};
