/**
 * The name the customer gave at sign-up, from the account's Supabase metadata (`first_name`, `last_name`),
 * joined as the profile takes it. Empty when the account has none (e.g. made before names were asked).
 */
export function signUpName(metadata: Record<string, unknown> | undefined): string {
  const part = (key: string) => (typeof metadata?.[key] === 'string' ? (metadata[key] as string).trim() : '');
  return [part('first_name'), part('last_name')].filter(Boolean).join(' ');
}
