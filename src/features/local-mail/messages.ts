import {
  type Credentials,
  type Action,
  inspectMail,
  label,
  excerpt,
  HIDDEN,
  checkAction,
  sendMail,
  letter,
  type MailRef,
  changeMail,
  selectMail,
  messageText,
} from '../../entities/mailbox/index.ts';
import { item, demoRows, fixture } from './demo.ts';
import type { State } from './storage/store.ts';

export async function inspectTarget(state: State, user: Credentials, a: Action) {
  if (a.type === 'send') return { sender: user ? user.login + '@naver.com' : 'demo' };
  if (user) return inspectMail(user, a.ref);
  const r = item(demoRows(state), a.ref);
  return { subject: label(r.subject, null), seen: r.seen, receivedAt: r.receivedAt };
}
export async function perform(
  state: State,
  user: Credentials,
  a: Action,
): Promise<Action | undefined> {
  checkAction(a);
  if (a.type === 'send') {
    if (user) await sendMail(user, letter(a));
    else {
      const rows = demoRows(state);
      if (rows.length >= 100) throw Error('LIMIT');
      // 합성 발송으로 실제로 입력한 주소나 본문을 메일함에 보존하지 않는다.
      rows.unshift({
        folder: 'Sent',
        uidValidity: '1',
        uid: Math.max(...rows.map((r) => r.uid)) + 1,
        seen: true,
        subject: '발송 연습 완료',
        text: '합성 발송 기록입니다.',
        receivedAt: new Date().toISOString(),
      });
      state.save(fixture, rows);
    }
    return;
  }
  let result: { undoRef?: MailRef; priorSeen?: boolean };
  if (user)
    result = await changeMail(
      user,
      a.ref,
      a.type === 'move'
        ? { type: 'move', destination: a.destination }
        : { type: 'read', seen: a.seen },
    );
  else {
    const rows = demoRows(state),
      r = item(rows, a.ref);
    if (a.type === 'move') {
      if (!['INBOX', '업무', 'Sent'].includes(a.destination)) throw Error('FOLDER');
      r.folder = a.destination;
      r.uid = Math.max(...rows.map((v) => v.uid)) + 1;
      result = { undoRef: { folder: r.folder, uidValidity: r.uidValidity, uid: r.uid } };
      rows.splice(rows.indexOf(r), 1);
      rows.unshift(r);
    } else {
      result = { priorSeen: r.seen };
      r.seen = a.seen;
    }
    state.save(fixture, rows);
  }
  if (a.type === 'move' && result.undoRef)
    return { type: 'move', ref: result.undoRef, destination: a.ref.folder };
  if (a.type === 'read' && result.priorSeen !== undefined && a.seen !== result.priorSeen)
    return { type: 'read', ref: a.ref, seen: result.priorSeen };
}

export async function selectMessages(
  user: Credentials,
  state: State | undefined,
  folder: string,
  limit = 5,
) {
  const rows = user
    ? await selectMail(user, folder, limit)
    : demoRows(state)
        .filter((r) => r.folder === folder)
        .slice(0, limit);
  return {
    messages: rows.map(({ uid, uidValidity, subject, receivedAt, seen }) => ({
      ref: { folder, uid, uidValidity },
      subject: label(subject, user),
      receivedAt,
      seen,
    })),
  };
}
export async function getMessage(user: Credentials, state: State | undefined, ref: MailRef) {
  const { subject, text, cut }: Awaited<ReturnType<typeof messageText>> = user
    ? await messageText(user, ref)
    : item(demoRows(state), ref);
  return {
    ref,
    subject: label(subject, user),
    ...(text === null
      ? {
          text:
            HIDDEN +
            ' 내 서버가 보낸 보안 메일입니다. 네이버 메일에서 직접 여세요. This is a security email from your own server. Open it in Naver Mail.',
          truncated: false,
        }
      : excerpt(text, subject, user, cut)),
  };
}
