export type Checkpoint = {
  grant: string;
  folder: string;
  uidValidity: string;
  before: number;
  next: number | null;
  key: string;
  at: number;
  limit: number;
  compact?: boolean;
};
