"use client";

import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/remote/api-client';
import type { LogoutResponse } from '../lib/dto';
import { useCurrentUserContext } from '../context/current-user-context';
import { useRouter } from 'next/navigation';

export const useLogout = () => {
  const { refresh } = useCurrentUserContext();
  const router = useRouter();

  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.post('/api/auth/logout');
      return response.data as LogoutResponse;
    },
    onSuccess: async () => {
      // 현재 사용자 상태를 갱신하여 로그아웃 상태로 만듭니다
      await refresh();
      // 홈 페이지로 이동
      router.push('/');
    },
  });
};
