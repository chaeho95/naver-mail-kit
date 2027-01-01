export type Kind = 'installed' | 'recovered' | 'connected' | 'access' | 'replay' | 'policy';
type Event = {
  id: string;
  at: number;
  kind: Kind;
  delivery: 'pending' | 'sent' | 'failed' | 'limited';
};
export type SecurityLog = { attempts: number[]; events: Event[] };
