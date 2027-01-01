import { randomId, type Context, type State } from './vault.ts';
import type { sendMail } from './smtp.ts';
import type { Credentials } from './mail.ts';

const day = 86400000;
const minute = 60000;
type Kind = 'installed' | 'recovered' | 'connected' | 'access' | 'replay' | 'policy';
type Event = {
  id: string;
  at: number;
  kind: Kind;
  delivery: 'pending' | 'sent' | 'failed' | 'limited';
};
export type SecurityLog = { attempts: number[]; events: Event[] };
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
      return '네이버 메일 확인과 최초 패스키 등록을 마쳤습니다. 아직 AI에 메일 접근 권한을 주지 않았습니다.\nSetup and passkey registration completed. No AI access was granted by setup.';
    case 'recovered':
      return '패스키가 교체되었고 기존 세션과 AI 연결이 해제되었습니다.\nPasskey replaced. Previous sessions and AI connections were revoked.';
    case 'access':
      return '5분 이내에 인증이 5회 거부되었습니다. 접근 성공을 의미하지 않습니다.\nFive authentication attempts were rejected within five minutes. This does not indicate a successful sign-in.';
    case 'policy':
      return 'AI 자동 승인 설정이 변경되었습니다. 직접 설정하지 않았다면 바로 연결을 해제하세요.\nAn automatic approval rule changed. Disconnect the AI if this was unexpected.';
    case 'replay':
      return '이미 사용한 인가 코드 또는 갱신 토큰이 다시 제출되어 해당 AI 연결을 차단했습니다. 중복 요청이 원인일 수도 있습니다.\nA previously used authorization code or refresh token was presented. This connection was revoked. Duplicate requests can also cause this.';
    case 'connected': {
      const name =
        detail && ['ChatGPT', 'Claude', 'Gemini'].includes(detail.client) ? detail.client : 'AI';
      return (
        name +
        ' 연결을 허용했습니다. / Connection approved for ' +
        name +
        '.\n' +
        (detail?.prepare ? '조회 및 변경 요청 / Read and request changes' : '조회 / Read')
      );
    }
  }
}
export async function deliverNotice(ctx: Context, task: NoticeTask, send: typeof sendMail) {
  let delivery: 'sent' | 'failed' = 'failed';
  try {
    const when = new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      dateStyle: 'medium',
      timeStyle: 'medium',
    }).format(task.at);
    await send(task.account, {
      to: task.account.login + '@naver.com',
      subject: '[Naver Agent Kit] 보안 알림 - ' + subject[task.kind],
      text: [
        when + ' (KST)',
        description(task),
        '본인의 활동이 아니라면 즐겨찾기에서 서버를 직접 열어 AI 연결을 확인하고 필요한 경우 네이버 앱 비밀번호를 폐기하세요. 인증번호와 복구 코드는 공유하지 마세요.',
        'If unexpected, open your bookmarked site, review connected apps and revoke the Naver app password if needed. Keep verification and recovery codes private.',
      ].join('\n\n'),
    });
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
