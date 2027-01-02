import { formatNumber, t, timestamp } from '../../shared/lib/locale.js';
import { facts, folder, route, styled, tag } from '../../shared/ui/elements.js';

export const mark = ({ type, seen }) =>
  type === 'send' ? 'send' : type === 'move' ? 'sort' : seen ? 'opened' : 'mail';

export function requestTitle({ type, seen }, count) {
  const ko = '메일 ' + formatNumber(count) + '통';
  const en = formatNumber(count) + (count === 1 ? ' message' : ' messages');
  if (type === 'send') return t('새 메일 발송', 'Send a new message');
  if (type === 'move') return t(ko + ' 이동', 'Move ' + en);
  return seen
    ? t(ko + ' 읽음으로 표시', 'Mark ' + en + ' as read')
    : t(ko + ' 안 읽음으로 표시', 'Mark ' + en + ' as unread');
}

// Everything here came from mail or an AI. Show it as text and never as markup or links.
export const requestTarget = ({ type, to, subject, folder: source, destination }) =>
  type === 'send'
    ? facts(
        [t('받는 사람', 'To'), tag('bdi', to)],
        [t('제목', 'Subject'), tag('bdi', subject || t('(제목 없음)', '(No subject)'))],
      )
    : type === 'move'
      ? route(source, destination)
      : folder(source);

export function requestDetails({ type, text }, mails = []) {
  const region = styled('div', 'review');
  region.tabIndex = 0;
  region.setAttribute('role', 'region');
  region.setAttribute('aria-label', t('요청 내용', 'Request details'));
  if (type === 'send') {
    region.append(styled('p', 'letter', text));
    return region;
  }
  region.append(
    styled(
      'ol',
      'mails',
      ...mails.map(({ uid, from, subject, receivedAt }) =>
        tag(
          'li',
          tag('bdi', subject || t('(제목 없음)', '(No subject)')),
          tag(
            'small',
            tag('bdi', from || t('(보낸 사람 없음)', '(No sender)')),
            receivedAt && tag('time', timestamp(receivedAt)),
            tag('span', t('메일 번호 ', 'Message no. ') + uid),
          ),
        ),
      ),
    ),
  );
  return region;
}
