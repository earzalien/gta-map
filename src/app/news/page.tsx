import type { Metadata } from 'next'
import SiteHeader from '@/components/SiteHeader'
import NewsTimeline from '@/components/guides/NewsTimeline'

export const metadata: Metadata = {
  title: 'Actualités — Carte GTA VI',
  description: 'Les annonces majeures de GTA VI, dans l’ordre, avec leurs sources.',
  robots: { index: false, follow: false },
}

export default function NewsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-6 pb-16">
        <h1 className="text-2xl font-semibold text-white">Actualités</h1>
        <p className="mt-1 mb-8 text-sm text-white/45">
          Chaque annonce majeure, avec le lien vers la source d’origine.
        </p>
        <NewsTimeline />
      </main>
    </>
  )
}
