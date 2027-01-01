import { z } from 'zod';

export type Category = 'work' | 'delivery' | 'promotion' | 'review';
const domain = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const address = z.email().max(254);
const rule = z
  .strictObject({
    category: z.enum(['work', 'delivery', 'promotion', 'review']),
    sender: address.optional(),
    domain: z.string().max(253).regex(domain).optional(),
  })
  .refine((r) => Boolean(r.sender) !== Boolean(r.domain));
export const pageFields = {
  folder: z
    .string()
    .min(1)
    .max(256)
    .regex(/^[^\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]+$/u)
    .optional(),
  step: z.enum(['start', 'resume', 'next', 'finish']).optional(),
  pageKey: z
    .string()
    .regex(/^[a-zA-Z0-9_-]{43}$/)
    .optional(),
  compact: z.boolean().optional(),
  limit: z.int().min(1).max(100).optional(),
  rules: z
    .array(rule)
    .max(30)
    .optional()
    .describe(
      'Optional suggestions only. Each rule has category and exactly one of sender or domain. Repeat on each page.',
    ),
};
export type Input = z.infer<z.ZodObject<typeof pageFields>>;
export function subjectCategories(s: string) {
  const categories = new Set<Exclude<Category, 'review'>>();
  if (
    /회의|면접|미팅|보고서|업무|검토 요청|마감|제안서|\b(meeting|interview|report|deadline|proposal)\b/iu.test(
      s,
    )
  )
    categories.add('work');
  if (/배송|택배|배달|발송 완료|\b(shipment|delivery|tracking|delivered)\b/iu.test(s))
    categories.add('delivery');
  if (/^\s*[[(](광고|ad|promo)[\])]/iu.test(s)) categories.add('promotion');
  return categories;
}
export const isNewsletter = (s: string) => /뉴스레터|\bnewsletter\b/iu.test(s);
export function suggest(s: string, sender?: string, rules: Input['rules'] = []): Category {
  if (s === '[민감 정보 보호]') return 'review';
  const categories: Set<Category> = subjectCategories(s);
  if (isNewsletter(s)) categories.add('promotion');
  // Header addresses are unverified. They may suggest a category, never a permission.
  if (rules.length && sender && address.safeParse(sender).success) {
    const name = sender.slice(sender.lastIndexOf('@') + 1).toLowerCase();
    for (const r of rules)
      if (r.sender === sender || r.domain?.toLowerCase() === name) categories.add(r.category);
  }
  return categories.size === 1 ? [...categories][0]! : 'review';
}
