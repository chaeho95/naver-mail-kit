export const readScope = 'mail:read';
export const prepareScope = 'mail:prepare';
type Consent = {
  id: string;
  client: string;
  clientHash: string;
  redirect: string;
  resource: string;
  scopes: string[];
  challenge: string;
  refresh: boolean;
  expires: number;
  state: string;
  browser: string;
};
export type Grant = Omit<Consent, 'state' | 'browser'> & {
  code: string;
  codeEnd: number;
  access?: string;
  accessEnd?: number;
  current?: string;
};
export type Grants = { pending?: Consent[]; active?: Grant[] };

export function prune(store: Grants, now: number) {
  store.pending = store.pending?.filter((item) => item.expires > now) ?? [];
  store.active =
    store.active?.filter((item) => item.expires > now && (item.access || item.codeEnd > now)) ?? [];
  return { pending: store.pending, active: store.active };
}
