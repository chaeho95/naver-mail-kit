import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { randomId, memoryVault, digest } from '../../src/entities/mailbox/index.ts';
import { oauthRequest, manage } from '../../src/features/manage-access/index.ts';

export const origin = 'https://fixture.vercel.app';
export const resource = origin + '/api/agent-mcp';
export const claude = 'https://claude.ai/api/mcp/auth_callback';
export const chatgpt = 'https://chatgpt.com/connector_platform_oauth_redirect';
export const dynamic = 'https://chatgpt.com/connector/oauth/id-0001';
export const google = ['', '-test', '-sandbox'].flatMap((host) =>
  ['r', 'a'].map(
    (path) =>
      'https://oauth-redirect' +
      host +
      '.googleusercontent.com/' +
      path +
      '/user_bound_custom-mcp-fixture',
  ),
);
export const fake = { login: 'fixture', password: 'fake-secret' };
export const scope = 'mail:read mail:prepare';
export const request = (ctx, path, init, notify) =>
  oauthRequest(new Request(origin + '/api/' + path, init), ctx, notify);
export const register = (ctx, options = {}) =>
  request(ctx, 'register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      client_name: 'untrusted',
      redirect_uris: [claude],
      grant_types: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_method: 'none',
      ...options,
    }),
  });
export async function fixture(options = {}, notify) {
  const secret = randomId(),
    session = randomId(),
    vault = memoryVault();
  const ctx = {
    origin,
    vault,
    sign: (input) => createHmac('sha256', secret).update(input).digest('base64url'),
  };
  await vault.change((s) => {
    s.owner = {
      active: { account: fake },
      session: { token: digest(session), end: Date.now() + 900000 },
    };
  });
  const response = await register(ctx, options);
  assert.equal(response.status, 201);
  const client = await response.json();
  const { client_id, client_secret, redirect_uris } = client;
  const code_verifier = randomId(),
    redirect_uri = redirect_uris[0];
  const state = randomId().repeat(32);
  const params = {
    response_type: 'code',
    client_id,
    resource,
    redirect_uri,
    state,
    code_challenge_method: 'S256',
    code_challenge: digest(code_verifier),
  };
  async function authorize(overrides = {}) {
    return request(ctx, 'authorize?' + new URLSearchParams({ ...params, ...overrides }));
  }
  async function consent(overrides = {}) {
    const response = await authorize(overrides);
    assert.equal(response.status, 302);
    const id = new URL(response.headers.get('location')).searchParams.get('consent');
    const cookie = response.headers.get('set-cookie');
    assert.match(
      cookie,
      /^__Host-nmail-flow=[A-Za-z0-9_-]{43}; HttpOnly; Secure; Path=\/; SameSite=Lax; Max-Age=300$/,
    );
    const flow = cookie.split(';')[0].split('=')[1];
    const act = (action, data = {}, browser = flow) =>
      manage(ctx, action, { id, ...data }, session, browser);
    return { act, id };
  }
  async function allow(prepare = false) {
    const { act, id } = await consent();
    const callback = new URL((await act('allow', { prepare })).redirect);
    assert.equal(callback.origin + callback.pathname, redirect_uri);
    assert.equal(callback.searchParams.get('iss'), origin);
    assert.equal(callback.searchParams.get('state'), state);
    const code = callback.searchParams.get('code');
    return { id, code };
  }
  async function post(fields, endpoint = 'token', headers = {}) {
    return request(
      ctx,
      endpoint,
      { method: 'POST', body: new URLSearchParams(fields), headers },
      notify,
    );
  }
  const exchange = (code, changes = {}, headers = {}) =>
    post(
      {
        client_id,
        grant_type: 'authorization_code',
        resource,
        code_verifier,
        redirect_uri,
        code,
        ...changes,
      },
      'token',
      headers,
    );
  const refresh = (refresh_token, changes = {}) =>
    post({ client_id, grant_type: 'refresh_token', resource, refresh_token, ...changes });
  return {
    ctx,
    allow,
    exchange,
    authorize,
    consent,
    post,
    client_id,
    client_secret,
    session,
    refresh,
  };
}
