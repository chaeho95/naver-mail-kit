import type { selectMessages } from '../../features/local-mail/index.ts';
import { suggest } from '../../features/organize-mail/index.ts';

// 사용자가 요청한 범위의 가려진 제목만 처리한다. 태그를 실제 폴더 이름으로 해석하지 않는다.
export function previewOrganization({ messages }: Awaited<ReturnType<typeof selectMessages>>) {
  const counts = { work: 0, delivery: 0, promotion: 0, review: 0 };
  const rows = messages.map((message) => {
    const category = suggest(message.subject);
    counts[category]++;
    return { ...message, category };
  });
  return {
    status: 'preview_only',
    counts,
    messages: rows,
    instructions:
      '제목만으로 추정한 업무, 배송, 광고와 뉴스레터, 직접 확인으로 나눈 결과입니다. 먼저 목록을 보여 주고 선택을 기다리세요. These are suggestions. Show the list first. Wait for the user before requesting a move to an existing folder.',
  };
}
