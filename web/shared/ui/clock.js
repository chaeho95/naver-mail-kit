import { t, timestamp } from '../lib/locale.js';
import { tag } from './elements.js';

const minute = 60_000;
const timers = new Set();

// Timers started for one screen must not change the next one.
export function later(action, delay) {
  const id = setTimeout(() => {
    timers.delete(id);
    action();
  }, delay);
  timers.add(id);
  return () => {
    clearTimeout(id);
    timers.delete(id);
  };
}
export function clearTimers() {
  timers.forEach(clearTimeout);
  timers.clear();
}

// Round down so that the screen never promises more time than the server allows.
export function timeLeft(ms) {
  const minutes = Math.floor(ms / minute);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (minutes < 1) return t('1분 미만 남음', 'Under 1 min left');
  if (hours < 1) return t(minutes + '분 남음', minutes + ' min left');
  if (days < 1) return t(hours + '시간 남음', hours + (hours === 1 ? ' hour left' : ' hours left'));
  return t(days + '일 남음', days + (days === 1 ? ' day left' : ' days left'));
}

export function countdown(expires) {
  const el = tag('time');
  function update() {
    const left = expires - Date.now();
    el.textContent = left > 0 ? timeLeft(left) : t('만료됨', 'Expired');
    if (left > 0) later(update, (left % minute) + 1);
  }
  update();
  el.dateTime = new Date(expires).toISOString();
  el.title = timestamp(expires);
  return el;
}
