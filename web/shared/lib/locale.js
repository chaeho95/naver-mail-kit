let english = false;
export const t = (ko, en) => (english ? en : ko);
export const guide = (id) => 'https://chaeho95.github.io/naver-mail-kit/#' + t('ko/', 'en/') + id;
export function switchLanguage() {
  english = !english;
}
export const formatNumber = (n) => n.toLocaleString(t('ko-KR', 'en-US'));
export const timestamp = (ms) =>
  new Date(ms).toLocaleString(t('ko-KR', 'en-US'), {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
