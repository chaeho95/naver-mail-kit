import { z } from 'zod';
import { type SortRule, type SortCategory, isPrivate } from '../../entities/mailbox/index.ts';
import { subjectCategories, isNewsletter } from './preview.ts';

const address = z.email().max(254);
export function classify(
  subject: string,
  sender: string | undefined,
  rules: SortRule[],
): SortCategory {
  if (isPrivate(subject)) return 'review';
  const choices: Set<SortCategory> = subjectCategories(subject);
  if (isNewsletter(subject)) choices.add('newsletter');
  if (/주문|쇼핑|구매|반품|장바구니|\b(order|shopping|purchase|returns?)\b/iu.test(subject))
    choices.add('shopping');
  if (/정산서|회계|재무|\b(finance|accounting|settlement)\b/iu.test(subject))
    choices.add('finance');
  if (sender && rules.length && address.safeParse(sender).success) {
    const host = sender.slice(sender.lastIndexOf('@') + 1).toLowerCase();
    for (const rule of rules)
      if (rule.sender === sender || rule.domain?.toLowerCase() === host) choices.add(rule.category);
  }
  return choices.size === 1 ? [...choices][0]! : 'review';
}
