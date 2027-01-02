import { t } from '../../shared/lib/locale.js';

export const isActive = (job) => ['pending', 'running', 'paused'].includes(job?.state);
// The owner has to act on these. A running job continues without the browser.
export const needsOwner = (job) =>
  ['pending', 'paused'].includes(job?.state) && job.expires > Date.now();
export function stateText(state) {
  const labels = {
    pending: t('일괄 승인 대기', 'Awaiting approval'),
    running: t('정리 중', 'Running'),
    paused: t('일시 중지', 'Paused'),
    completed: t('정리 완료', 'Completed'),
    cancelled: t('중지됨', 'Stopped'),
    expired: t('만료됨', 'Expired'),
  };
  return labels[state];
}
export const stateTone = (state) =>
  ({ pending: 'wait', paused: 'wait', running: 'good', completed: 'good' })[state] ?? 'plain';
// Round down. A job with unchecked mail must not show 100%.
export const scannedPercent = ({ scanned, total }) =>
  total ? Math.min(100, Math.floor((scanned / total) * 100)) : 0;
