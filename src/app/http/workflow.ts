import { type Context, Fault } from '../../entities/mailbox/index.ts';
import { prepareSort, organize } from '../../features/organize-mail/index.ts';
import { createQueue } from '../../features/web-review/index.ts';

export function webWorkflow(
  ctx: Context,
  grant: string,
  scopes: string[],
  services?: Parameters<typeof createQueue>[3],
) {
  return {
    prepare: scopes.includes('mail:prepare'),
    async plan(input: Parameters<typeof prepareSort>[2]) {
      if (!scopes.includes('mail:prepare') || !scopes.includes('mail:read'))
        throw new Fault(403, 'unauthorized');
      return prepareSort(ctx, grant, input);
    },
    async page(input: Parameters<typeof organize>[2]) {
      if (!scopes.includes('mail:read')) throw new Fault(403, 'unauthorized');
      return organize(ctx, grant, input);
    },
    queue: createQueue(ctx, grant, scopes, services),
  };
}
