import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HIDDEN, excerpt, isPrivate, label } from '../../src/entities/mailbox/index.ts';
import { classify } from '../../src/features/organize-mail/classify.ts';
import { stage } from '../../src/features/organize-mail/stage.ts';

// 모두 지어낸 제목과 본문이다.
const fake = { login: 'sampleid', password: 'ABCD1234EFGH' };
const X = HIDDEN;

test('무슨 메일인지 알 수 있도록 제목은 그대로 보여 준다', () => {
  for (const title of [
    '[네이버] 새로운 환경에서 로그인 되었습니다',
    '2027년 1월 카드 이용대금 명세서',
    '[현대카드] 12,000원 결제 승인 안내',
    '건강검진 예약 안내 (2027.01.15 09:30)',
    '비밀번호가 2027-01-02에 변경되었습니다',
    '[Naver Mail Kit] 보안 알림 - Gemini 연결 허용',
    'Your Example invoice for January 2, 2027',
    'Your password was changed on 2 January 2027',
    '[GitHub] Please review the security alert (#1234)',
    'Claude Code 2.1.358 released',
    'code review requested on naver-mail-kit #42',
    'Invoice #20270102 from Example',
    '주문번호 2027010212345678 배송이 시작되었습니다',
    '주문번호: 48291375 / 비밀번호 없이 조회하세요',
    '사업자등록번호 123-45-67890 안내',
    '고객센터 1588-1234로 문의하세요',
    '비밀번호를 잊으셨나요? 02-1234-5678로 문의하세요',
    '인증번호를 010-1234-5678로 보냈습니다',
    '회의 10:30, 3층 1203호',
    'COVID-19 방역 안내',
    '[광고] 최대 50% 할인! 코드 리뷰 이벤트',
    '[쿠팡] 할인 코드 안내: WELCOME10',
    '우편번호 06236 코드 안내',
    'iPhone15에서 로그인했습니다. 본인이 아니면 비밀번호를 바꾸세요',
    '급여 명세서 3,500,000원',
    '3/4분기 실적 보고',
    'Node.js/TypeScript 세미나',
    'naver.com 메일 점검 안내',
    'https://example.com/ 에서 확인하세요',
    'teacher@example.com 님이 문서를 공유했습니다',
  ])
    assert.equal(label(title, fake), title);
});

test('인증번호, 비밀번호와 카드번호는 값만 가리고 나머지 글은 남긴다', () => {
  for (const [title, shown] of [
    ['[네이버] 인증번호는 123456 입니다', `[네이버] 인증번호는 ${X} 입니다`],
    ['[네이버] 인증번호123456입니다', `[네이버] 인증번호${X}입니다`],
    [
      '[Web발신] 본인확인 인증번호[482913]를 입력해주세요',
      `[Web발신] 본인확인 인증번호[${X}]를 입력해주세요`,
    ],
    ['인증번호 482913, 유효시간 5분', `인증번호 ${X}, 유효시간 5분`],
    ['인증번호는 4829 13입니다', `인증번호는 ${X}입니다`],
    ['인 증 번 호 : 1 2 3 4 5 6', `인 증 번 호 : ${X}`],
    ['인증번호 １２３４５６', `인증번호 ${X}`],
    ['인\u200b증번호 12\u200b34\u200b56', `인증번호 ${X}`],
    ['인증번호: 2027', `인증번호: ${X}`],
    ['인증번호 20270102', `인증번호 ${X}`],
    ['123456 is your Instagram code', `${X} is your Instagram code`],
    ['G-123456 is your Google verification code', `${X} is your Google verification code`],
    ['FB-48291 is your Facebook confirmation code', `${X} is your Facebook confirmation code`],
    ['482913은(는) Facebook 계정 코드입니다', `${X}은(는) Facebook 계정 코드입니다`],
    ['Your ChatGPT code is 123456', `Your ChatGPT code is ${X}`],
    ['Use 482913 to sign in with your code', `Use ${X} to sign in with your code`],
    ['[Slack] 확인 코드: ABC-123', `[Slack] 확인 코드: ${X}`],
    ['Slack confirmation code: ABC-DEF', `Slack confirmation code: ${X}`],
    ['Your Steam Guard code: 5XK2P', `Your Steam Guard code: ${X}`],
    ['Your Notion login code is fabric-unicorn-yearn', `Your Notion login code is ${X}`],
    ['로그인 코드 7F3K-9QWE', `로그인 코드 ${X}`],
    ['OTP 4821', `OTP ${X}`],
    ['482913', X],
    ['482 913', X],
    ['임시 비밀번호: aB3$kd!9', `임시 비밀번호: ${X}`],
    ['임시 비밀번호는 abcd1234 입니다', `임시 비밀번호는 ${X} 입니다`],
    ['Your temporary password is Kx7pQ2mZ', `Your temporary password is ${X}`],
    ['password: hunterabc', `password: ${X}`],
    ['비밀번호 = correct-horse', `비밀번호 = ${X}`],
    ['신한카드 1234-5678-9012-3456 이용 안내', `신한카드 ${X} 이용 안내`],
    ['카드 4111111111111111 등록', `카드 ${X} 등록`],
    ['주민등록번호 900101-1234567 확인', `주민등록번호 ${X} 확인`],
    ['계좌 110-123-456789로 입금해 주세요', `계좌 ${X}로 입금해 주세요`],
    ['API key sk-abcDEF12345678901234567890', `API key sk-${X}`],
  ])
    assert.equal(label(title, fake), shown);
});

test('계정을 열 수 있는 링크는 사이트 주소만 남긴다', () => {
  for (const [title, shown] of [
    ['재설정 https://example.com/reset?token=abcdef', `재설정 https://example.com/${X}`],
    ['https://user:secret@example.com/a', `https://example.com/${X}`],
    ['www.example.com/login?key=12345 확인', `www.example.com/${X} 확인`],
    ['me2.do/5aBcD12e 에서 확인하세요', `me2.do/${X} 에서 확인하세요`],
  ])
    assert.equal(label(title, fake), shown);
});

test('내 아이디와 앱 비밀번호는 띄어 쓰거나 줄표를 넣어도 가린다', () => {
  for (const [title, shown] of [
    ['sampleid님, 환영합니다', `${X}님, 환영합니다`],
    ['SampleID@naver.com', `${X}@naver.com`],
    ['abcd-1234-efgh 전달드립니다', `${X} 전달드립니다`],
    ['비번 A B C D 1 2 3 4 E F G H', `비번 ${X}`],
    ['sampleidea 공모전', 'sampleidea 공모전'],
  ])
    assert.equal(label(title, fake), shown);
  assert.equal(label('sampleid 안내', { login: 's.a+m(p', password: '[x]*' }), 'sampleid 안내');
  assert.equal(label('s.a+m(p 안내', { login: 's.a+m(p', password: '[x]*' }), `${X} 안내`);
});

test('제목이 아닌 값과 지나치게 긴 제목은 그대로 내보내지 않는다', () => {
  for (const value of [undefined, null, 1, {}]) assert.equal(label(value, fake), '');
  assert.equal(label('가'.repeat(1024), null), '가'.repeat(120));
  assert.equal(label('가'.repeat(1025), null), X);
  assert.equal(label('안\u0000내\u202e\r\n문', null), '안 내 문');
});

test('본문은 줄을 유지하고 제목이나 다른 줄의 낱말로도 인증번호를 알아본다', () => {
  for (const [subject, body, shown] of [
    [
      'Google 인증 코드',
      '안녕하세요.\r\n\r\n아래 번호를 입력하세요.\r\n\r\n482913\r\n\r\n© 2027 Example LLC',
      `안녕하세요.\n\n아래 번호를 입력하세요.\n\n${X}\n\n© 2027 Example LLC`,
    ],
    ['확인', '인증번호\n\n482913, 5분 안에 입력하세요.', `인증번호\n\n${X}, 5분 안에 입력하세요.`],
    [
      '이메일 주소를 확인하세요',
      '확인 코드는 아래와 같습니다.\n\nABC-DEF',
      `확인 코드는 아래와 같습니다.\n\n${X}`,
    ],
    [
      'Your login code',
      'Copy this login code:\n\nfabric-unicorn-yearn-tidy',
      `Copy this login code:\n\n${X}`,
    ],
    [
      '임시 비밀번호 발급',
      '새 비밀번호는 아래와 같습니다.\n\nx9K$d82mQ!\n\n==========\n고객센터 02-1234-5678\nhttps://example.com/\nhelp@example.com',
      `새 비밀번호는 아래와 같습니다.\n\n${X}\n\n==========\n고객센터 02-1234-5678\nhttps://example.com/\nhelp@example.com`,
    ],
    [
      '배송 안내',
      '상품이 2027년 1월 3일 도착합니다.\n운송장번호: 123456789012\n금액: 12,000원\n문의: 1588-1234',
      '상품이 2027년 1월 3일 도착합니다.\n운송장번호: 123456789012\n금액: 12,000원\n문의: 1588-1234',
    ],
    [
      '카드 이용 안내',
      '현대카드 승인\n홍*동님\n12,000원 일시불\n01/02 12:30 편의점',
      '현대카드 승인\n홍*동님\n12,000원 일시불\n01/02 12:30 편의점',
    ],
    ['입금 안내', '국민은행 123456-01-234567\n금액 50,000원', `국민은행 ${X}\n금액 50,000원`],
  ])
    assert.deepEqual(excerpt(body, subject, fake), { text: shown, truncated: false });
});

test('긴 본문은 값을 가린 뒤 4,000자에서 자르고 끊긴 번호를 내보내지 않는다', () => {
  const line = '가'.repeat(399) + '\n';
  const exact = excerpt(line.repeat(10), '회의', null);
  assert.deepEqual(exact, { text: line.repeat(10), truncated: false });
  const long = excerpt(line.repeat(20), '회의', null);
  assert.deepEqual(long, { text: line.repeat(10), truncated: true });
  // 링크가 줄어들면 뒤쪽 글이 앞으로 당겨져 잘린 자리의 번호까지 보일 수 있다.
  const link = 'https://example.com/' + 'a'.repeat(300) + '\n';
  const filled = link.repeat(50);
  const card = '카드 1234-5678-9012-3456';
  for (const gap of [' ', '\n']) {
    const body = filled + gap.repeat(16384 - filled.length - 20) + card;
    for (const shown of [
      excerpt(body, '회의', null),
      excerpt(body.slice(0, 16384), '', null, true),
    ]) {
      assert.equal(shown.truncated, true);
      assert.ok(shown.text.length < 4000);
      assert.doesNotMatch(shown.text, /카드|1234|5678/);
    }
  }
  const emoji = excerpt('가' + '📨'.repeat(3000), '회의', null).text;
  assert.equal(emoji, '가' + '📨'.repeat(1999));
});

test('악의적으로 만든 본문도 짧은 시간 안에 처리한다', () => {
  const size = 16384;
  for (const part of [
    '1',
    '1 ',
    '1-',
    '1.',
    '1,',
    'a1',
    'a-',
    'a.',
    'A',
    '가',
    'https://',
    'www.',
    'jan ',
    'jan',
    '₩1',
    '코드',
    '코드:',
    '비밀번호 ',
    '주문번호 ',
    'order no. ',
    'access ',
    'sampleid',
    'ABCD 1234 ',
    '\n',
    '1\n',
    'ﷺ',
  ]) {
    for (const context of ['', '인증번호 code 계좌 ']) {
      const body = (context + part.repeat(size)).slice(0, size);
      const start = performance.now();
      excerpt(body, '인증번호', fake);
      label(body.slice(0, 1024), fake);
      isPrivate(body.slice(0, 1024));
      const spent = performance.now() - start;
      assert.ok(spent < 1500, JSON.stringify(part) + ' ' + Math.round(spent) + 'ms');
    }
  }
});

test('사람이 메일마다 확인하지 않는 정리에서는 민감한 주제를 계속 제외한다', () => {
  for (const title of [
    '[네이버] 새로운 환경에서 로그인 되었습니다',
    '카드 주문 결제 안내',
    '건강검진 배송 안내',
    'Payment order',
    '회의 ' + X,
    '주문 123456',
    '회의 https://example.com/',
    '회의' + ' '.repeat(1100),
  ]) {
    assert.equal(isPrivate(title), true, title);
    assert.equal(classify(title, undefined, []), 'review', title);
  }
  assert.equal(isPrivate('주간 회의'), false);
  const run = {
    sources: [{ folder: 'INBOX', uidValidity: '1', before: 10, total: 4 }],
    index: 0,
    destinations: { work: '업무', shopping: '쇼핑' },
    rules: [],
    groups: [],
    scanned: 0,
    review: 0,
    unconfirmed: 0,
  };
  stage(
    run,
    {
      messages: [
        { uid: 9, uidValidity: '1', subject: '주간 회의' },
        { uid: 8, uidValidity: '1', subject: '주문 카드 결제' },
        { uid: 7, uidValidity: '1', subject: 'sampleid 회의' },
        { uid: 6, uidValidity: '1', subject: '회의' + '\u200b'.repeat(1100) + '급여' },
      ],
      next: null,
    },
    fake,
  );
  assert.deepEqual(
    run.groups.map(({ destination, uids, change }) => [destination ?? change.destination, uids]),
    [['업무', [9]]],
  );
  assert.equal(run.review, 3);
});
