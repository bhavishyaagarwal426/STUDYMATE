import { redirect } from 'next/navigation';
import { account } from '@/server/account';
import { RevisionSession } from '@/components/revision-session';
export const dynamic = 'force-dynamic';
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params, session = await account().catch(() => null);
  if (!session) redirect(`/${locale}/account`);
  return <main id="main" className="page-width revision-page"><RevisionSession/></main>;
}
