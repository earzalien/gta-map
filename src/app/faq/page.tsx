import type { Metadata } from 'next'
import SiteHeader from '@/components/SiteHeader'
import FaqList from '@/components/guides/FaqList'

export const metadata: Metadata = {
  title: 'FAQ — Carte GTA VI',
  description: 'Réponses courtes aux questions courantes sur GTA VI.',
  robots: { index: false, follow: false },
}

export default function FaqPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-6 pb-16">
        <h1 className="text-2xl font-semibold text-white">Questions fréquentes</h1>
        <p className="mt-1 mb-8 text-sm text-white/45">
          Réponses courtes, appuyées sur les annonces officielles.
        </p>
        <FaqList />
      </main>
    </>
  )
}
