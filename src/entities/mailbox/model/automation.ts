import { z } from 'zod';
import { policyFields } from './policy.ts';

const rules = policyFields;
export const inputs = z.strictObject({
  moves: rules.shape.moves.max(10),
  read: rules.shape.read.max(10),
  send: rules.shape.recipients.max(10),
  max: z.int().min(1).max(10000),
  hours: z.int().min(1).max(24),
});
export type Policy = Omit<z.infer<typeof inputs>, 'hours'> & { expires: number; remaining: number };
type Claim = { hash: string; at: number; send: boolean };
export type Automation = { policies: Record<string, Policy>; claims: Claim[] };
