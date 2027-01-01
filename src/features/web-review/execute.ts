import type { credentials } from '../../entities/mailbox/index.ts';
import {
  sendMail,
  changeMail,
  inspectMail,
  inspectBatch,
  changeBatch,
  type Job,
} from '../../entities/mailbox/index.ts';

export const live = { sendMail, changeMail, inspectMail, inspectBatch, changeBatch };
type Account = NonNullable<ReturnType<typeof credentials>>;
export async function execute(account: Account, a: Job['action'], services: typeof live) {
  if (a.type === 'batch') return services.changeBatch(account, a);
  if (a.type === 'send')
    return services.sendMail(account, { to: a.to, subject: a.subject, text: a.text });
  return services.changeMail(
    account,
    a.ref,
    a.type === 'move'
      ? { type: 'move', destination: a.destination }
      : { type: 'read', seen: a.seen },
  );
}
