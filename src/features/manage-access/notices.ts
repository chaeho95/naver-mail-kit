import {
  type Kind,
  type Credentials,
  type State,
  randomId,
  type Context,
  type sendMail,
} from '../../entities/mailbox/index.ts';
import { renderEmail } from '../../shared/ui/email.ts';

const day = 86400000;
const minute = 60000;
export type NoticeTask = {
  id: string;
  at: number;
  kind: Kind;
  account: NonNullable<Credentials>;
  detail?: { client: string; prepare: boolean } | undefined;
};
const subject = {
  installed: '설치 및 패스키 등록 완료',
  recovered: '패스키 복구 완료',
  connected: '새 AI 연결 승인',
  policy: '자동 승인 설정 변경',
  access: '반복된 접근 실패 감지',
  replay: 'OAuth 인증 정보 재사용 감지',
};
const daily = { installed: 1, recovered: 5, connected: 10, access: 5, replay: 5, policy: 10 };
function entries(state: State, now: number) {
  return state.security?.events.filter((e) => e.at > now - day) ?? [];
}
export function recentNotices(state: State) {
  return entries(state, Date.now())
    .slice(-8)
    .reverse()
    .map(({ kind, at, delivery }) => ({ kind, at, delivery }));
}

// Reserve inside the same compare-and-swap as the event. Delivery happens only
// after commit. Keep timestamps and fixed event types, never raw requests or mail.
export function reserveNotice(
  state: State,
  kind: Kind,
  detail?: NoticeTask['detail'],
): NoticeTask | undefined {
  const account = state.owner.active?.account;
  if (!account) return;
  const now = Date.now(),
    events = entries(state, now);
  const matching = events.filter((e) => e.kind === kind);
  const last = matching.at(-1);
  const cooling = kind === 'access' ? 30 * minute : kind === 'replay' ? minute : 0;
  const limited =
    matching.filter((e) => e.delivery !== 'limited').length >= daily[kind] ||
    (!!last && last.at > now - cooling);
  // Coalesce duplicate events without extending the cooldown on each failure.
  if (limited && last && (last.delivery === 'limited' || last.at > now - cooling)) return;
  const id = randomId();
  events.push({ id, at: now, kind, delivery: limited ? 'limited' : 'pending' });
  state.security = { attempts: state.security?.attempts ?? [], events };
  if (limited) return;
  return { account, id, at: now, kind, detail };
}

function description({ kind, detail }: NoticeTask) {
  switch (kind) {
    case 'installed':
      return {
        title: '설치를 마쳤습니다',
        lines: [
          '네이버 메일 확인과 패스키 등록이 끝났습니다. 아직 어떤 AI도 내 메일을 볼 수 없습니다.',
          "내 서버의 '내 AI 연결' 메뉴에서 사용할 AI를 연결하세요.",
        ],
        english: {
          title: 'Setup is complete',
          lines: [
            "Your Naver Mail and passkey are registered. No AI can read your mail yet. Open 'My AI' on your server to connect one.",
          ],
        },
      };
    case 'recovered':
      return {
        title: '패스키를 새로 등록했습니다',
        lines: [
          '이전 패스키와 로그인은 더 이상 쓸 수 없습니다. AI 연결도 모두 해제됐으니 사용할 AI를 다시 연결하세요.',
        ],
        english: {
          title: 'New passkey registered',
          lines: [
            'Your previous passkey and sign-ins no longer work. All AI connections were removed, so connect your AI again.',
          ],
        },
      };
    case 'access':
      return {
        urgent: true,
        title: '인증 시도가 여러 번 거절됐습니다',
        lines: [
          '5분 안에 인증이 5회 실패해 모두 차단했습니다. 누군가 로그인에 성공했다는 뜻은 아닙니다.',
          '코드를 잘못 입력했거나 연결이 해제된 AI가 다시 접속하려 할 때도 이 알림이 옵니다.',
        ],
        english: {
          title: 'Repeated sign-in attempts were rejected',
          lines: [
            'Five attempts failed within five minutes and all were blocked. This does not mean anyone signed in. A mistyped code or a disconnected AI can also cause this.',
          ],
        },
      };
    case 'policy':
      return {
        title: '자동 승인 설정이 바뀌었습니다',
        lines: ["켜져 있는지와 허용 범위는 내 서버의 '내 AI 연결' 메뉴에서 확인하세요."],
        english: {
          title: 'Automatic approval settings changed',
          lines: ["Open 'My AI' on your server to check whether it is on and what it allows."],
        },
      };
    case 'replay':
      return {
        urgent: true,
        title: 'AI 연결 하나를 차단했습니다',
        lines: [
          '한 번만 쓸 수 있는 인증 정보가 다시 제출돼 그 AI의 연결을 끊었습니다. AI가 같은 요청을 두 번 보냈을 때도 생깁니다.',
          '계속 쓰려면 AI를 다시 연결하세요.',
        ],
        english: {
          title: 'One AI connection was blocked',
          lines: [
            'Sign-in data that works only once was submitted again, so that connection was revoked. A duplicate request can also cause this. Connect the AI again to keep using it.',
          ],
        },
      };
    case 'connected': {
      const name =
        detail && ['ChatGPT', 'Claude', 'Gemini'].includes(detail.client) ? detail.client : 'AI';
      return {
        title: name + ' 연결을 허용했습니다',
        lines: detail?.prepare
          ? [
              name + '가 메일을 조회하고 변경이나 발송을 요청할 수 있습니다.',
              '자동 승인을 켜기 전에는 내 서버에서 승인한 요청만 실행합니다.',
            ]
          : [name + '가 메일을 조회할 수 있습니다. 변경이나 발송은 요청할 수 없습니다.'],
        facts: [
          ['AI', name],
          ['권한', detail?.prepare ? '메일 조회와 이동, 읽음 변경, 발송 요청' : '메일 조회'],
        ] as [string, string][],
        english: {
          title: name + ' is connected',
          lines: [
            detail?.prepare
              ? name +
                ' can read your mail and request changes or sends. Until you turn on automatic approval, only requests you approve on your server will run.'
              : name + ' can read your mail. It cannot request changes or sends.',
          ],
        },
      };
    }
  }
}
function compose(task: NoticeTask) {
  const { english, facts = [], ...message } = description(task);
  const when = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(task.at);
  return renderEmail({
    ...message,
    label: '보안 알림',
    facts: [...facts, ['시각', when + ' (KST)']],
    care: {
      title: '내가 한 일이 아니라면',
      lines: [
        '즐겨찾기로 내 서버를 열어 모르는 AI의 연결을 해제하세요. 네이버에서 이 서버의 앱 비밀번호를 삭제하면 메일 접근이 모두 끊깁니다.',
        '인증번호와 복구 코드는 누구에게도 알려 주지 마세요.',
      ],
    },
    english: {
      ...english,
      lines: [
        ...english.lines,
        'If this was not you, open your server from your bookmark and disconnect any AI you do not recognize. Deleting the app password in Naver stops all mail access through this server. Keep verification and recovery codes private.',
      ],
    },
  });
}
export async function deliverNotice(ctx: Context, task: NoticeTask, send: typeof sendMail) {
  let delivery: 'sent' | 'failed' = 'failed';
  try {
    const { text, html } = compose(task);
    await send(
      task.account,
      {
        to: task.account.login + '@naver.com',
        subject: '[Naver Mail Kit] 보안 알림 - ' + subject[task.kind],
        text,
      },
      html,
    );
    delivery = 'sent';
  } catch {
    // SMTP may have accepted the message even if the response was lost. Never retry.
  }
  try {
    await ctx.vault.change((state) => {
      const item = state.security?.events.find((e) => e.id === task.id);
      if (item?.delivery === 'pending') item.delivery = delivery;
    });
  } catch {
    // A notice must not invalidate or repeat the operation it describes.
  }
  return delivery;
}

// Shared counters aggregate failures across functions. A short local circuit
// breaker bounds writes during bursts. Expected initial MCP discovery 401s are excluded.
export function accessMonitor(ctx: Context | undefined, send?: typeof sendMail) {
  let until = 0,
    inFlight = 0;
  return async function rejected() {
    if (!ctx || !send || Date.now() < until || inFlight >= 5) return;
    inFlight++;
    try {
      const task = await ctx.vault.change((state) => {
        if (!state.owner.active) throw Error('unconfigured');
        const now = Date.now();
        const sec = (state.security ??= { attempts: [], events: [] });
        const last = entries(state, now).findLast((e) => e.kind === 'access');
        if (last && last.at + 30 * minute > now) {
          until = last.at + 30 * minute;
          throw Error('cooldown');
        }
        sec.attempts = sec.attempts.filter((t) => t > now - 5 * minute);
        sec.attempts.push(now);
        if (sec.attempts.length < 5) return;
        sec.attempts = [];
        return reserveNotice(state, 'access');
      });
      if (task) {
        until = task.at + 30 * minute;
        await deliverNotice(ctx, task, send);
      }
    } catch {
      until = Math.max(until, Date.now() + 10000);
    } finally {
      inFlight--;
    }
  };
}
