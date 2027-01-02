export type Credentials = { login: string; password: string } | null;
export type OwnerAccount = NonNullable<Credentials>;
export type Session = { token: string; end: number };
type Challenge = { challenge: string; end: number };
export type PasskeyRecord = { id: string; publicKey: string; counter: number; user: string };
export type Pending = Session & {
  account: OwnerAccount;
  setupBinding?: string;
  otp?: { mac: string; end: number; attempts: number };
  registration?: Challenge & { user: string };
};

export type Owner = {
  active?: { account: OwnerAccount; key: PasskeyRecord; recovery: string };
  pending?: Pending;
  mails?: number[];
  session?: Session;
  logins?: (Session & Challenge)[];
};
