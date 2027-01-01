let owner = new AbortController();
export const ownerSignal = () => owner.signal;

export function cancelOwnerRequests() {
  const previous = owner;
  owner = new AbortController();
  previous.abort(Error('unauthorized'));
}

export async function api(action, fields = {}) {
  // Leave room for the owner's 60 s server limit. Never replay an uncertain write.
  const signal = AbortSignal.any([ownerSignal(), AbortSignal.timeout(70_000)]);
  const res = await fetch('/api/owner', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    mode: 'same-origin',
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    signal,
    body: JSON.stringify({ action, ...fields }),
  });
  const json = await res.json();
  signal.throwIfAborted();
  if (!res.ok) throw Error(json.error);
  return json;
}
