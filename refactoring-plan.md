====================================================
REFCTORING PLAN — LMS 코드베이스 전반 리팩토링 제안
====================================================

문서 목적: 본 문서는 현재 코드베이스의 코드 스멜을 체계적으로 진단하고, SOLID/DRY/클린코드 원칙에 기반해 구조적 개선 중심의 리팩토링 계획을 우선순위와 구현 복잡도, 테스트 가능성까지 포함하여 제안합니다.


1) 문제 요약과 접근 방식

- 요약: 전반적으로 구조는 모듈화가 잘 되어 있고 Hono + Next App Router + React Query를 적절히 사용하고 있습니다. 다만, (1) Supabase 카운터 업데이트 방식, (2) Server/Client Supabase 클라이언트 중복과 보안 경계, (3) 프런트엔드 일관된 Client Component 규칙 불일치, (4) UI 컴포넌트 일부의 'use client' 누락, (5) 서비스 계층의 any 남용과 타입 안전성 저하 등 개선 지점이 확인됩니다.
- 접근: 기능별 파일을 빠르게 스캔한 후, 규칙(RULER) 위반/잠재 버그/구조적 중복/가독성 저하를 코드 스멜로 분류하고, 높은 임팩트부터 해결하는 ‘상위 우선순위 → 하위’ 순서로 제안합니다.


2) 코드 스멜 진단 (긴급도 높은 순)

Smell A — Supabase 카운터 업데이트에 rpc 잘못된 사용 + any 캐스팅
- 위치: src/features/courses/backend/service.ts
- 내용: enroll/unenroll 시
  ```ts
  // 문제 예시
  await supabase.from('courses').update({
    enrollments_count: supabase.rpc('increment', { x: 1 }) as any,
  }).eq('id', courseId);
  ```
  이는 rpc 호출을 update 값으로 전달하는 오용이며, TypeScript any 캐스팅으로 오류를 숨깁니다.
- 원칙 위반: 신뢰할 수 없는 any 사용(타입 안전성), 오작동 가능성, 숨겨진 런타임 에러 유발
- 긴급도: 10
- 조치 방안(구조적):
  1) 가이드라인에 맞춰 “조회 → 계산 → 업데이트” 패턴으로 전환
  2) 경쟁 조건 방지(선택): 후속 단계에서 `increment_enrollments_count(course_id, delta)` 같은 Postgres 함수 도입을 검토 (현재 가이드라인은 raw() 금지이므로 1차는 앱 레이어에서 처리)
- 테스트 가능: 서비스 단위 테스트(행위 검증), 통합 테스트(수강 신청/취소 후 카운터 값 검증)
- 복잡도: 6
- 제안 코드
  ```ts:src/features/courses/backend/service.ts
  // ...
  // 1) 증가 시
  const { data: before, error: beforeErr } = await supabase
    .from('courses')
    .select('enrollments_count')
    .eq('id', courseId)
    .single();

  if (beforeErr || !before) {
    return failure(500, coursesErrorCodes.enrollmentFailed, beforeErr?.message ?? '카운터 조회 실패');
  }

  const { error: updateErr } = await supabase
    .from('courses')
    .update({ enrollments_count: (before.enrollments_count ?? 0) + 1 })
    .eq('id', courseId);

  if (updateErr) {
    return failure(500, coursesErrorCodes.enrollmentFailed, updateErr.message);
  }
  // 2) 감소 시에도 동일 패턴 적용
  ```


Smell B — Server/Client Supabase 클라이언트 중복과 보안 경계 불명확
- 위치: src/lib/supabase/server.ts, src/lib/supabase/server-client.ts, src/backend/supabase/client.ts
- 내용: server.ts에서 service-role 키를 사용해 `createServerClient`를 생성합니다. SSR 사용자 세션 확인 용도에 service-role 키 사용은 RLS 우회를 초래할 수 있어 위험합니다. 동일 목적의 server-client.ts가 존재해 중복과 혼선이 있습니다.
- 원칙 위반: 보안 경계 모호(SRP 위반), 중복(DRY 위반)
- 긴급도: 9
- 조치 방안:
  1) SSR/미들웨어/레이아웃에서 사용하는 서버용 클라이언트는 `anon key`만 사용 (server-client.ts 유지)
  2) Hono(서버 내부)에서만 service-role 키 사용 (backend/supabase/client.ts 유지)
  3) src/lib/supabase/server.ts 제거 또는 server-client.ts로 대체 export
- 테스트 가능: 미들웨어/SSR 경로 접근 테스트(권한/리다이렉트), 보안 스모크 테스트
- 복잡도: 5
- 제안 코드
  ```ts:src/lib/supabase/server.ts
  // 권장: 이 파일을 삭제하고, server-client.ts만 사용
  // 필요 시 아래처럼 대체 내보내기
  export { createSupabaseServerClient as createClient } from './server-client';
  ```


Smell C — ‘모든 컴포넌트 Client’ 규칙 불일치 + 인증 가드 이중화
- 위치: src/app/layout.tsx(서버 컴포넌트), src/app/(protected)/layout.tsx(클라이언트), middleware.ts
- 내용: RULER는 프런트 전부 Client Component를 권장하지만 RootLayout은 서버이며, 인증 가드는 미들웨어와 Protected 레이아웃에서 중복 수행됩니다.
- 원칙 위반: 일관성/단일 책임(SRP), 중복(DRY)
- 긴급도: 8
- 조치 방안:
  1) 인증 리다이렉트는 미들웨어 단일화(권한 없는 접근 → /login?redirectedFrom=...)
  2) (선택) Protected 레이아웃은 단순 UI 보호(깜빡임 방지)만 담당
  3) RootLayout의 서버 데이터 로딩 제거: CurrentUser는 클라이언트에서 컨텍스트 초기화(초기 스냅샷 없이 lazy fetch)로 전환
     - Next 권장 관점에서 RootLayout은 서버여도 무방하나, 데이터는 클라이언트에서
- 테스트 가능: 라우팅 E2E, 미들웨어 리다이렉트 테스트
- 복잡도: 6
- 제안 코드
  ```tsx:src/app/layout.tsx
  // 서버 레이아웃은 유지하되, server-side user load 제거
  export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
      <html lang="ko" suppressHydrationWarning>
        <body className="antialiased font-sans">
          <Providers>
            {children}
          </Providers>
        </body>
      </html>
    );
  }
  ```


Smell D — UI 컴포넌트 일부에 'use client' 누락
- 위치: src/components/ui/button.tsx, input.tsx, alert.tsx 등 일부
- 내용: RULER 상 “모든 컴포넌트 client”를 강제합니다. 현재 일부 UI는 지시자 누락
- 원칙 위반: 합의된 팀 규칙 위반
- 긴급도: 6
- 조치 방안: 상단에 'use client' 추가(자동화 스크립트 또는 일괄 패치)
- 테스트 가능: 빌드/런타임 경계 오류(서버 컴포넌트 경고) 부재 확인
- 복잡도: 2
- 제안 코드
  ```ts:src/components/ui/button.tsx
  'use client';
  // 나머지 동일
  ```


Smell E — 서비스 계층의 any 다수 사용과 타입 미정의(Database 타입 비어있음)
- 위치: 서비스 전반(dashboard/courses), src/lib/supabase/types.ts(Database = Record<never>)
- 내용: any/느슨한 캐스팅으로 런타임 에러 탐지가 지연됨
- 원칙 위반: 타입 안정성, 유지보수성
- 긴급도: 7
- 조치 방안:
  1) 최소 스키마 기반 타입 정의(수동) 추가 → lib/supabase/types.ts 보강
  2) Supabase select 후 `as unknown as TargetType` + zod 검증 패턴 확립
  3) eslint에서 `@typescript-eslint/no-explicit-any` 점진 활성화(경고)
- 테스트 가능: 타입 체크 + 런타임 파싱 실패 케이스 단위 테스트
- 복잡도: 7
- 제안 코드
  ```ts:src/lib/supabase/types.ts
  export type Database = {
    public: {
      Tables: {
        courses: {
          Row: { id: string; enrollments_count: number; /* ... */ };
        };
        enrollments: { Row: { id: string; /* ... */ } };
        // 필요 테이블만 우선 정의(점진 확대)
      };
    };
  };
  ```


Smell F — 인증 흐름 중복(미들웨어 vs Protected 레이아웃)
- 위치: middleware.ts, src/app/(protected)/layout.tsx
- 내용: 두 경로에서 모두 리다이렉트/가드를 수행하여 관리 포인트 증가
- 원칙 위반: DRY
- 긴급도: 6
- 조치 방안: 미들웨어에서만 리다이렉트, Protected 레이아웃은 뷰 상태 보호로 범위 축소
- 테스트 가능: 접근 제어 E2E 시나리오
- 복잡도: 3


Smell G — ESLint 규칙 과도 비활성화로 품질 저하 가능
- 위치: eslint.config.mjs
- 내용: no-explicit-any, no-unused-vars 등 해제
- 긴급도: 5
- 조치 방안: 경고 수준으로 점진 활성화 + autofix 가능한 규칙부터 도입
- 테스트 가능: npm run lint
- 복잡도: 3


Smell H — Dead/Confusing Code: 사용되지 않는 Supabase client 모듈
- 위치: src/lib/supabase/client.ts
- 내용: 검색 기준 미사용. 유지 이유가 없다면 제거 또는 README에 용도 명시
- 긴급도: 4
- 조치 방안: 삭제 또는 사용처 부여하여 혼란 제거
- 테스트 가능: 빌드/검색
- 복잡도: 1


3) 조치 방법(구조적 개선 우선) 정리

As a senior-level developer, I need to 전반 구조를 해치지 않으면서 보안/안정성/일관성을 높이는 방향으로 리팩토링하고, 타입 안정성을 강화하여 유지보수성을 높여야 합니다. To accomplish this, I need to:
1. Supabase 카운터 업데이트 로직을 올바른 패턴으로 교체
2. SSR/클라이언트 Supabase 클라이언트 경계 정리(anon vs service-role)
3. 인증 가드 단일화(미들웨어 중심) 및 레이아웃 간소화
4. UI 컴포넌트에 'use client' 일괄 적용
5. Database 타입 최소 정의 + any 축소 + zod 검증 일관화
6. ESLint 규칙 점진 강화

To resolve these steps, I need the following solutions:
- 서비스 계층 공통 유틸: select → parse(zod) → map → respond 패턴 표준화
- Supabase 클라이언트: server-client.ts(anon), backend/supabase/client.ts(service-role)로 역할 고정, 나머지 중복 제거
- 인증: 미들웨어에서만 리다이렉트, Protected 레이아웃은 UI 안전장치로 범위 축소
- 타입: 필수 테이블만 우선 타입 정의하고 점진 추가(스키마 우선)
- 린트: any 경고화 → CI에서 경고 수 모니터링


4) 테스트 가능성 점검

- 서비스 단위 테스트: 카운터 증가/감소, 에러 브랜치
- 통합 테스트: /api/courses/:id/enroll | /enrollment 흐름, 대시보드 API happy-path
- E2E: 미들웨어 리다이렉트, Protected 레이아웃 표시 제어, 코스 상세 페이지 네비게이션
- 정적 점검: npm run lint, 타입 체크(tsc --noEmit), 빌드(next build)


5) 복잡도(1-10) 요약

- A 카운터 패치: 6
- B Supabase 경계 정리: 5
- C 인증/레이아웃 정리: 6
- D use client 보강: 2
- E 타입/any 정리: 7
- F 인증 중복 제거: 3
- G ESLint 점진 강화: 3
- H Dead code 정리: 1


6) 당장 실행할 개선 계획(2-3 스프린트)

스프린트 1 (안전성/보안/일관성)
1. A 패치: enroll/unenroll 카운터 로직 교체(조회→업데이트)
2. B 정리: server.ts 제거 또는 server-client.ts 재노출로 통합, service-role은 Hono에서만
3. C 일부: RootLayout의 server-side user load 제거, 미들웨어 리다이렉트만 유지
4. D 수행: UI 컴포넌트 상단에 'use client' 일괄 추가

스프린트 2 (타입/품질 체계화)
5. E 진행: Database 최소 타입 정의 후 dashboard/courses 서비스 any 제거(unknown→타입 캐스팅 + zod)
6. F 마무리: Protected 레이아웃을 UI 보호(로딩/깜빡임) 전용으로 축소
7. G 적용: ESLint에서 any 사용 경고 수준 활성화, CI에 린트 보고
8. H 수행: 미사용 supabase/client.ts 제거 또는 README에 용도 명시


부록) 변경 예시 스니펫 모음

1. enroll 카운터 업데이트 교체
```ts:src/features/courses/backend/service.ts
// (중략) 수강 신청 성공 이후
const { data: before, error: beforeErr } = await supabase
  .from('courses')
  .select('enrollments_count')
  .eq('id', courseId)
  .single();
if (beforeErr || !before) {
  return failure(500, coursesErrorCodes.enrollmentFailed, beforeErr?.message ?? '카운터 조회 실패');
}
const { error: updateErr } = await supabase
  .from('courses')
  .update({ enrollments_count: (before.enrollments_count ?? 0) + 1 })
  .eq('id', courseId);
if (updateErr) {
  return failure(500, coursesErrorCodes.enrollmentFailed, updateErr.message);
}
```

2. server.ts 정리(중복 제거)
```ts:src/lib/supabase/server.ts
// 삭제 권장. 유지 시에는 server-client.ts를 재사용하도록 변경
export { createSupabaseServerClient as createClient } from './server-client';
```

3. RootLayout에서 server-side user load 제거
```tsx:src/app/layout.tsx
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body className="antialiased font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

4. UI 컴포넌트에 'use client' 추가
```ts:src/components/ui/button.tsx
'use client';
// 나머지 동일
```


검토/향후 고도화 제안
- 카운터 경쟁 조건 해결을 위해 Postgres 함수(rpc) + 보안 정의자(security definer)로 원자적 증가/감소를 후속 도입
- Supabase 스키마 타입 자동 생성(supabase gen types) 파이프라인 구축 → Database 타입 자동 반영
- 서비스 레이어 공통 에러 핸들링 헬퍼(toServiceResult) 추가로 try/catch 패턴 축소
- 로깅 일관화: logger.info/error에 구조화된 필드 추가(요청ID, 사용자ID, 경로)


부록 체크리스트(실행 전)
- [ ] npm run lint 무오류
- [ ] 타입 체크 무오류(tsc --noEmit)
- [ ] next build 성공
- [ ] /api 코스/대시보드 엔드포인트 수동 점검

