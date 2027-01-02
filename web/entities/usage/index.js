import { t } from '../../shared/lib/locale.js';

export const freeCommands = 500_000;
const names = () => ({
  commands: t('Redis 명령', 'Redis commands'),
  ticks: t('정리 처리 횟수', 'sorting steps'),
  bytes: t('예상 통신량', 'estimated traffic'),
});

// Returns nothing when any figure is missing, so that the screen never shows a guess.
export function readUsage(usage) {
  const label = names();
  const figures = Object.keys(label).map((key) => {
    const used = usage?.[key];
    const limit = usage?.limits?.[key];
    if (!Number.isSafeInteger(used) || used < 0 || !Number.isSafeInteger(limit) || limit <= 0)
      return undefined;
    // Round down. 99.9% must not look like a limit that was reached.
    return { key, label: label[key], used, limit, percent: Math.floor((used / limit) * 100) };
  });
  if (figures.includes(undefined)) return null;
  const near = figures.filter((item) => item.used >= item.limit * 0.8);
  const reached = figures.filter((item) => item.used >= item.limit);
  return {
    month: usage.month,
    figures,
    near,
    reached,
    highest: figures.reduce((a, b) => (b.used / b.limit > a.used / a.limit ? b : a)),
    nearFree: usage.commands >= freeCommands * 0.8,
  };
}
