import type {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
const storageOrigin=process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).origin : '';
const config: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ['@studymate/ui', '@studymate/core', '@studymate/tokens', '@studymate/ingest', '@studymate/ai'],
  async headers() {
    return [{source: '/(.*)', headers: [
      {key: 'X-Content-Type-Options', value: 'nosniff'},
      {key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin'},
      {key: 'X-Frame-Options', value: 'DENY'},
      {key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=()'},
      {key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com" + (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '') + "; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com " + storageOrigin + (process.env.NODE_ENV === 'development' ? ' ws: wss:' : '') + "; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"},
      ...(process.env.NODE_ENV === 'production' ? [{key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains'}] : [])
    ]}];
  }
};
export default withNextIntl(config);
