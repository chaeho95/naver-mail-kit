import { t, formatNumber } from '../../shared/lib/locale.js';

export const readAccess = () =>
  t(
    '메일함 이름과 건수, 제목, 본문 일부를 AI에 전달합니다.',
    'Your AI can receive folder names, counts, subjects and message excerpts.',
  );
export const prepareAccess = () =>
  t('이동, 읽음 변경, 발송 요청', 'Request moves, read status changes and sends');

export const clientName = ({ client, id }) => client + ' #' + id.slice(-6);
export const limitText = (n) =>
  t(formatNumber(n) + '건', formatNumber(n) + (n === 1 ? ' action' : ' actions'));
