import { redirect } from 'next/navigation';

/** Rute lama: artikel Hub kini dibuka di /app/pengetahuan/[slug] (dialihkan di server). */
export default function HubArticleRedirectPage({ params }: { params: { slug: string } }) {
  redirect(`/app/pengetahuan/${encodeURIComponent(params.slug)}`);
}
