export type MutateFn = <T>(
  url: string,
  method: 'POST' | 'PATCH' | 'DELETE',
  payload?: unknown
) => Promise<T | null>;
