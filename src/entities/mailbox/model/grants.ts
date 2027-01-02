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
  // 새 토큰을 발급한 뒤에도 만료될 때까지 받아 주는 이전 액세스 토큰이다.
  earlier?: { access: string; end: number }[];
  current?: string;
  // 방금 교체한 갱신 토큰이다. 요청이 겹치거나 응답을 받지 못해 다시 보낸 경우에만 잠시 받아 준다.
  replaced?: { refresh: string; end: number };
};
export type Grants = { pending?: Consent[]; active?: Grant[] };

export function prune(store: Grants, now: number) {
  store.pending = store.pending?.filter((item) => item.expires > now) ?? [];
  store.active =
    store.active?.filter((item) => item.expires > now && (item.access || item.codeEnd > now)) ?? [];
  return { pending: store.pending, active: store.active };
}
