import { redirect } from 'next/navigation';
import { account } from '@/server/account';
import { MaterialStatus } from '@/components/material-status';
import { z } from 'zod';
import {createProvider} from '@studymate/ai/providers';
export const dynamic = 'force-dynamic';
export default async function Page({ params }: {
    params: Promise<{
        locale: string;
        id: string;
    }>;
}) {
    const { locale, id } = await params;
    const session = await account().catch(() => null);
    if (!session)
        redirect(`/${locale}/account`);
    if (!z.string().uuid().safeParse(id).success)
        redirect(`/${locale}/home`);
    let providerName='';try{providerName=createProvider().name;}catch{/* Authored demo remains available. */}
    return <main id="main" className="page-width material-page"><MaterialStatus id={id} providerName={providerName}/></main>;
}
