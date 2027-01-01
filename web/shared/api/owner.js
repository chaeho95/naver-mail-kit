export async function api(action, fields = {}) {
  const res = await fetch('/api/owner', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    mode: 'same-origin',
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    body: JSON.stringify({ action, ...fields }),
  });
  const json = await res.json();
  if (!res.ok) throw Error(json.error);
  return json;
}
