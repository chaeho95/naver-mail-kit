import { t, formatNumber } from '../../shared/lib/locale.js';
import { styled } from '../../shared/ui/elements.js';

export const readAccess = () =>
  t(
    'AI가 메일함 이름과 건수, 제목, 읽음 상태, 본문 일부를 여러 번 조회할 수 있습니다. 이 서버는 메일을 읽을 때마다 승인을 받지 않습니다.',
    'Your AI can repeatedly read folder names, message counts, subjects, read status and message excerpts. This server does not ask you to approve each read.',
  );
export const readLabel = () => t('메일 조회', 'Mail access');
export const prepareAccess = () =>
  t('이동, 읽음 변경, 발송 요청', 'Request moves, read status changes and sends');
export const canPrepare = ({ scopes }) => scopes.includes('mail:prepare');
export const automatic = ({ policy }) => policy?.expires > Date.now() && policy.remaining > 0;

export const clientName = ({ client, id }) => client + ' #' + id.slice(-6);
// ChatGPT and Claude share a first letter. Two letters keep their badges apart.
export function clientBadge(client) {
  const badge = styled('span', 'avatar', client.slice(0, 2));
  badge.setAttribute('aria-hidden', 'true');
  return badge;
}
export const limitText = (n) =>
  t(formatNumber(n) + '건', formatNumber(n) + (n === 1 ? ' action' : ' actions'));
