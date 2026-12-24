export function previewEnabled() {
  const target = process.env.VERCEL_ENV;
  const authUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  return process.env.GOBELA_WHATIF_PREVIEW === '1' &&
    (target === 'preview' || (!target && process.env.NODE_ENV === 'development')) &&
    /^https:\/\/[a-z0-9]{20}\.supabase\.co\/?$/.test(authUrl) &&
    !authUrl.includes('mcyvyqieygpbtcheouzr');
}
