import {
  type Context,
  digest,
  randomId,
  credentials,
  Fault,
  prune,
  type sendMail,
  type State,
  requireOwner,
  sortSummary,
  monthlySortBudget,
  sortLimits,
  policyFor,
  savedPages,
  setAutomation,
  clearGrant,
  equal,
  prepareScope,
  readScope,
} from '../../../entities/mailbox/index.ts';
import { type NoticeTask, recentNotices, reserveNotice, deliverNotice } from '../notices.ts';
import {
  registered,
  provider,
  error,
  idPattern,
  resource,
  parseScopes,
  consentLife,
  headers,
  grantLife,
} from './client.ts';
import { issue } from './tokens.ts';

export async function authorize(ctx: Context, p: URLSearchParams) {
  const client = registered(ctx, p.get('client_id'));
  const redirect = p.get('redirect_uri') ?? '';
  const label = provider(redirect);
  if (!client || !label || !client.redirects.includes(digest(redirect)))
    return error('invalid_request');
  // PKCE는 항상 필수다. 클라이언트가 상태값을 보낸 경우에만 그대로 돌려준다.
  const state = p.get('state') ?? '';
  if (p.has('state') && !/^[\x21-\x7e]{1,4096}$/.test(state)) return error('invalid_request');
  const challenge = p.get('code_challenge') ?? '';
  if (p.get('response_type') !== 'code') return error('unsupported_response_type');
  if (!idPattern.test(challenge) || p.get('code_challenge_method') !== 'S256')
    return error('invalid_request');
  if (p.get('resource') !== resource(ctx.origin)) return error('invalid_target');
  const requested = parseScopes(p.get('scope'), client.allowed);
  if (!requested) return error('invalid_scope');
  const id = randomId(),
    browser = randomId();
  await ctx.vault.change((s) => {
    if (!credentials(s)) throw new Fault(403, 'unconfigured');
    const now = Date.now();
    const { pending } = prune(s.grants, now);
    if (pending.length >= 6) throw new Fault(429, 'busy');
    pending.push({
      id,
      client: label,
      clientHash: digest(client.id),
      redirect,
      resource: resource(ctx.origin),
      scopes: requested,
      challenge,
      refresh: client.refresh,
      expires: now + consentLife * 1000,
      state,
      browser: digest(browser),
    });
  });
  return new Response(null, {
    status: 302,
    headers: {
      ...headers,
      location: ctx.origin + '/?consent=' + id,
      'set-cookie':
        '__Host-nmail-flow=' +
        browser +
        '; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=' +
        consentLife,
    },
  });
}

export async function manage(
  ctx: Context,
  action: string,
  data: Record<string, unknown>,
  session: string,
  flow = '',
  notify?: typeof sendMail,
): Promise<object> {
  let task: NoticeTask | undefined;
  function handle(state: State) {
    task = undefined;
    requireOwner(state, session);
    const now = Date.now();
    const { pending, active } = prune(state.grants, now);
    if (action === 'connections') {
      return {
        ...sortSummary(state),
        connections: active.map(({ id, client, scopes }) => ({
          id,
          client,
          scopes,
          ...policyFor(state, id),
          ...savedPages(state, id),
        })),
        notices: recentNotices(state),
      };
    }
    if (action === 'policy') {
      setAutomation(state, data.id, data.policy);
      if (notify) task = reserveNotice(state, 'policy');
      return { message: 'updated' };
    }
    if (action === 'disconnect') {
      if (typeof data.id === 'string') clearGrant(state, data.id);
      state.grants.active = active.filter((g) => g.id !== data.id);
      return {};
    }
    const request = pending.find((item) => item.id === data.id);
    if (
      !request ||
      request.resource !== resource(ctx.origin) ||
      !idPattern.test(flow) ||
      !equal(request.browser, digest(flow))
    )
      throw new Fault(400, 'consent_expired');
    const { client, redirect, scopes, state: clientState } = request;
    if (action === 'consent') return { client, redirect, scopes };
    state.grants.pending = pending.filter((item) => item !== request);
    const target = new URL(redirect);
    target.searchParams.set('iss', ctx.origin);
    if (clientState) target.searchParams.set('state', clientState);
    if (action === 'deny') target.searchParams.set('error', 'access_denied');
    else if (action === 'allow') {
      if (!state.owner.session || state.owner.session.end <= now + 10 * 60000)
        throw new Fault(401, 'unauthorized');
      if (active.length >= 10) throw new Fault(409, 'connection_limit');
      if (data.prepare === true && !scopes.includes(prepareScope))
        throw new Fault(400, 'invalid_scope');
      const code = issue(ctx, 'c', request.id);
      active.push({
        id: request.id,
        clientHash: request.clientHash,
        challenge: request.challenge,
        refresh: request.refresh,
        resource: request.resource,
        client,
        redirect,
        scopes: data.prepare === true ? scopes : [readScope],
        code: digest(code),
        codeEnd: now + 60_000,
        expires: now + grantLife,
      });
      target.searchParams.set('code', code);
      if (notify)
        task = reserveNotice(state, 'connected', { client, prepare: data.prepare === true });
    } else throw new Fault(400, 'invalid_request');
    return { redirect: target.href };
  }
  if (action === 'connections') {
    const state = await ctx.vault.read();
    const result = handle(state);
    const usage = await ctx.vault.usage?.().catch(() => null);
    if (!usage) return { ...result, usage: null };
    const { month, commands } = usage;
    const { ticks, bytes } = monthlySortBudget(state, month);
    return { ...result, usage: { month, commands, ticks, bytes, limits: sortLimits } };
  }
  if (action === 'consent') return handle(await ctx.vault.read());
  const response = await ctx.vault.change(handle);
  // Never send inside a retryable transaction. An SMTP failure must not repeat consent.
  if (task && notify) await deliverNotice(ctx, task, notify);
  return response;
}
