import { redirect } from 'next/navigation';

/** Rute lama: artikel Hub kini dibuka di /app/pengetahuan/[slug] (dialihkan di server). */
export default async function HubArticleRedirectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/app/pengetahuan/${encodeURIComponent(slug)}`);
}
