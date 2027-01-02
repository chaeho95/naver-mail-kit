import type { Credentials } from './owner-record.ts';

// AI가 무슨 메일인지 알 수 있도록 제목과 본문은 그대로 전달한다. 다른 사람이 악용할 수 있는 값만 바꾼다.
export const HIDDEN = '[민감 정보 보호]';
const SUBJECT_INPUT = 1024;
const SUBJECT_LIMIT = 120;
const BODY_INPUT = 16 * 1024;
const BODY_LIMIT = 4000;
const CUT_TAIL = 64;

// 보이지 않는 문자나 전각 숫자로 값을 숨겨도 같은 기준으로 찾는다.
function tidy(line: string) {
  return line
    .normalize('NFKC')
    .replace(/[\p{Cf}\p{Cs}]/gu, '')
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .trim();
}
const compact = (text: string) => text.replace(/[\s._-]/gu, '');

// 로그인이나 비밀번호 재설정 링크는 주소만으로 계정을 열 수 있다. 어느 사이트인지만 남긴다.
function hideLinks(text: string) {
  return text
    .replace(/(?:[a-z][a-z0-9+.-]{1,20}:\/\/|\bwww\.)[^\s<>"']+/giu, (link) => {
      const [, scheme = '', host = '', rest = ''] =
        /^([a-z][a-z0-9+.-]*:\/\/)?([^/?#]*)(.*)$/iu.exec(link) ?? [];
      const site = scheme + host.slice(host.lastIndexOf('@') + 1);
      return /[^/.,;:!)\]}]/u.test(rest) ? site + '/' + HIDDEN : site + rest;
    })
    .replace(
      /(?<![\w@./-])((?:[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?\.){1,4}[a-z]{2,24})\/(?=[^\s<>"']*[\d?=])[^\s<>"']+/giu,
      (_, host: string) => host + '/' + HIDDEN,
    );
}

function hideOwn(text: string, credentials: Credentials) {
  if (!credentials) return text;
  for (const [value, bounded] of [
    [credentials.password, false],
    [credentials.login, true],
  ] as const) {
    const letters = Array.from(compact(value.normalize('NFKC')), (c) =>
      c.replace(/[\\^$.*+?()[\]{}|/-]/gu, '\\$&'),
    );
    if (!letters.length) continue;
    const pattern = letters.join('[\\s._-]{0,3}');
    text = text.replace(
      new RegExp(bounded ? '(?<![a-z0-9])' + pattern + '(?![a-z0-9])' : pattern, 'giu'),
      HIDDEN,
    );
  }
  return text;
}

const account =
  /계좌|예금주|입금|송금|이체|은행|주민등록|외국인등록|운전면허|\biban\b|\baccount (?:number|no\b)/iu;
function hideNumbers(text: string) {
  const cards = text
    // 주민등록번호와 외국인등록번호
    .replace(/(?<!\d)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]) ?- ?\d{7}(?!\d)/gu, HIDDEN)
    // 카드번호
    .replace(/(?<!\d)\d{4}([ -])\d{4}\1\d{4}\1\d{4}(?!\d)/gu, HIDDEN)
    .replace(/(?<!\d)(?:[3-69]\d|2[2-7])\d{14}(?!\d)/gu, HIDDEN)
    .replace(/(?<!\d)3[47]\d{2}([ -]?)\d{6}\1\d{5}(?!\d)/gu, HIDDEN)
    // API 키처럼 글자와 숫자가 섞인 긴 값
    .replace(/(?<![a-z0-9])(?=[a-z]*\d)(?=\d*[a-z])[a-z0-9]{16,}(?![a-z0-9])/giu, HIDDEN);
  return account.test(cards)
    ? cards.replace(/(?<![\d-])(?!0\d{1,2}-)\d(?:-?\d){9,15}(?![\d-])/gu, HIDDEN)
    : cards;
}

const koreanCode =
  /(?:인증|확인|보안|승인|접속|로그인|가입|복구|일회용|임시|핀)(?:번호|코드|암호|키)|등록(?:코드|키)|비밀번호|비번|패스워드|패스코드|otp|2fa|mfa/iu;
const englishCode =
  /\b(?:verification|security|confirmation|log-?in|sign-?in|sign-?up|access|authentication|authorization|one[- ]?time|temporary|recovery|backup|reset|activation|pairing|device)\s+(?:codes?|pin|key)\b|\bpass(?:word|code|phrase|key)s?\b|\b(?:otp|2fa|mfa|pin)\b/iu;
const plainCode = /\bcodes?\b|코드/iu;

// 날짜, 시각, 금액, 전화번호, 버전과 주문번호처럼 이름이 붙은 번호는 인증번호가 아니므로 그대로 둔다.
const month = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]{0,6}\\.?';
const dated = [
  '(?:19|20)\\d{2} ?[.\\-/년] ?\\d{1,2}(?: ?[.\\-/월] ?\\d{1,2}(?: ?일)?)?(?!\\d)',
  '\\d{1,2}[.\\-/]\\d{1,2}[.\\-/](?:19|20)\\d{2}(?!\\d)',
  '(?:19|20)\\d{2} ?년',
  '\\d{1,2}:\\d{2}(?::\\d{2})?(?!\\d)',
  '\\d[\\d,]{0,15}(?:원|달러|%)',
  '\\d{1,6}(?:\\.\\d{1,6}){2,5}',
].join('|');
const ordinary = [
  dated,
  month + ' \\d{1,2}(?:st|nd|rd|th)?,? (?:19|20)\\d{2}(?!\\d)',
  '\\d{1,2} ' + month + ',? (?:19|20)\\d{2}(?!\\d)',
  '(?:©|\\(c\\)|copyright) ?(?:19|20)\\d{2}(?: ?- ?(?:19|20)\\d{2})?(?!\\d)',
  '[₩$€£¥] ?\\d[\\d,.]*',
  '(?:우편|주문|운송장|송장|배송|예약|접수|문의|상품|계약|고객|회원|사업자(?: ?등록)?|등록|관리|게시물) ?번호(?:는|은|가)? ?:? ?[a-z0-9-]{4,24}(?![a-z0-9])',
  '\\b(?:order|invoice|tracking|shipment|booking|reservation|ticket|receipt|case|issue|zip code|postal code)(?: (?:number|no\\.?|id))?(?: is)? ?:? ?#?[a-z-]{0,6}\\d[a-z0-9-]{3,24}(?![a-z0-9])',
  '(?:\\+\\d{1,3}[- ]?\\d{1,2}|0\\d{1,2})[-) ] ?\\d{3,4}[- ]\\d{4}(?!\\d)',
  '1[568]\\d{2}-\\d{4}(?!\\d)',
].join('|');
// 숫자 사이에 빈칸이나 줄표가 있거나, 글자와 숫자가 섞여 있어도 찾는다. iPhone15 같은 이름은 제외한다.
const digits = '\\d{4,10}|\\d{2,4}(?:[ -]\\d{2,4}){1,2}|\\d(?:[ -]\\d){3,9}';
const mixed =
  '(?![a-z]{4,}\\d{1,3}(?![a-z0-9-]))(?=[a-z-]*\\d)(?=[\\d-]*[a-z])[a-z0-9]{1,12}(?:-[a-z0-9]{2,12}){0,3}';
const anyCode = new RegExp(
  `(${ordinary})|(?<![a-z0-9@./_-])(?:${mixed})(?![a-z0-9@_-])|(?<!\\d)(?<!\\d[.,])(?:${digits})(?!\\d|[.,]\\d)`,
  'giu',
);
const plainDigits = new RegExp(
  `(${ordinary}|(?:19|20)\\d{2}(?!\\d)|#\\d+)|(?<![\\p{L}\\d/_-])(?<!\\d[.,])(?:\\d{3}[ -]\\d{3}|\\d{2}(?:[ -]\\d{2}){2}|\\d{4,8})(?![a-z\\d/_-]|[.,]\\d)`,
  'giu',
);
// '비밀번호: 값'이나 '코드는 값'처럼 바로 이어진 값이다. 쿠폰이나 우편번호는 제외한다.
const notSecret =
  '쿠폰|할인|프로모션|상품|우편|국가|지역|추천|바|qr|coupon|promo|discount|voucher|product|zip|postal|country|area|referral|status|error|bar';
const named = new RegExp(
  `((?<!(?:${notSecret}) ?)(?:코드|암호|비밀 ?번호|비번|패스워드|(?:인증|보안|승인|접속|일회용|핀) ?번호|\\b(?:code|pin|otp|password|passcode|passphrase)\\b)(?: ?(?:는|은|가|이|is|was))?\\s{0,6}([:=-]?)\\s{0,6}["'(\\[<]?)(\\d{2,4}(?:[ -]\\d{2,4}){1,2}(?!\\d)|[!-~]{3,64})`,
  'giu',
);
const password = /암호|비밀 ?번호|비번|패스워드|pass(?:word|code|phrase)/iu;
const startsDated = new RegExp(`^(?:${dated})`, 'iu');
// 한 줄에 여섯 자리 이상 숫자만 있으면 인증번호라는 말이 없어도 가린다.
const aloneDigits = /^(?:\d{6,8}|\d{3}[ -]\d{3}|\d(?: \d){3,7})$/gmu;
const aloneToken = /^[!-~]{4,64}$/gmu;
const address = /:\/\/|@|^www\.|^[\w-]+(?:\.[\w-]+)+\/?$/iu;

function looksRandom(value: string) {
  const core = value.replace(/^[^a-z0-9]+|[^a-z0-9]+$/giu, '');
  return (
    /\d/u.test(core) ||
    /^[A-Z-]{4,}$/u.test(core) ||
    (core.match(/-/gu)?.length ?? 0) > 1 ||
    /[^a-z0-9-]/iu.test(core)
  );
}

function hideCodes(text: string, context: string) {
  const all = context + '\n' + text;
  const strong = koreanCode.test(compact(all)) || englishCode.test(all);
  const result = text.replace(aloneDigits, HIDDEN);
  if (!strong && !plainCode.test(all)) return result;
  return result
    .replace(named, (match, before: string, separator: string, value: string) => {
      if (address.test(value) || startsDated.test(value)) return match;
      if (!looksRandom(value) && !(separator && password.test(before))) return match;
      return before + HIDDEN + (/[.,;:!?'")\]>]+$/u.exec(value)?.[0] ?? '');
    })
    .replace(aloneToken, (value) =>
      address.test(value) || startsDated.test(value) || !looksRandom(value) ? value : HIDDEN,
    )
    .replace(strong ? anyCode : plainDigits, (match, safe?: string) =>
      safe === undefined ? HIDDEN : match,
    );
}

function protect(text: string, credentials: Credentials, context = '') {
  return hideCodes(hideNumbers(hideOwn(hideLinks(text), credentials)), context);
}

// 제목과 폴더 이름은 한 줄로 줄여서 보여 준다.
export function label(value: unknown, credentials: Credentials): string {
  if (typeof value !== 'string') return '';
  if (value.length > SUBJECT_INPUT) return HIDDEN;
  return Array.from(protect(tidy(value), credentials))
    .slice(0, SUBJECT_LIMIT)
    .join('');
}

// 본문은 줄을 유지한다. 인증번호라는 말이 제목이나 다른 줄에만 있어도 함께 판단한다.
export function excerpt(value: string, subject: string, credentials: Credentials, cut = false) {
  const lines = value.slice(0, BODY_INPUT).split(/\r?\n/u).map(tidy).join('\n');
  const partial = cut || value.length > BODY_INPUT || lines.length > BODY_INPUT;
  const safe = protect(
    lines.slice(0, BODY_INPUT),
    credentials,
    tidy(subject.slice(0, SUBJECT_INPUT)),
  );
  // 중간에서 잘린 끝에는 번호의 일부만 남아 알아보지 못할 수 있으므로 버린다.
  const text = partial ? safe.slice(0, -CUT_TAIL) : safe;
  return {
    text: text.slice(0, BODY_LIMIT).replace(/\p{Cs}$/u, ''),
    truncated: partial || text.length > BODY_LIMIT,
  };
}

// 사람이 메일마다 확인하지 않는 정리에서는 값이 없어도 주제가 민감하면 옮기지 않는다.
const topics = [
  /인증|일회용|보안|로그인|비밀번호|비번|복구|재설정|본인확인|승인번호|개인정보|주민등록/u,
  /결제|계좌|입금|출금|카드|급여|세금|대출|은행|송금|보험|의료|검진|진료|처방|병원|진단/u,
  /otp|2fa|mfa|pass(word|code|key)|verif|authenticat|security|signin|login|recover|reset|accesscode|\b(code|pin|token)\b/iu,
  /bank|payment|invoice|medical|health|salary|payroll|https?:|www\.|@/iu,
  /(?:\p{N}[\s.-]*){4}|\b(?=[a-zA-Z\d]{5,}\b)(?=[a-zA-Z\d]*\d)[a-zA-Z\d]+\b|\b[A-Z]{6,8}\b/u,
];
export function isPrivate(value: string): boolean {
  if (value.length > SUBJECT_INPUT || value.includes(HIDDEN)) return true;
  const text = tidy(value);
  const joined = compact(text).toLowerCase();
  return topics.some((pattern) => pattern.test(text) || pattern.test(joined));
}
