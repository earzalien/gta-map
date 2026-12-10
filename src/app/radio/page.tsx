import type { Metadata } from 'next'
import SiteHeader from '@/components/SiteHeader'
import RadioList from '@/components/catalog/RadioList'

export const metadata: Metadata = {
  title: 'Radio — Carte GTA VI',
  description: 'Stations de radio de GTA VI, animateurs et tracklists complètes.',
  robots: { index: false, follow: false },
}

export default function RadioPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1">
        <div className="px-4 pt-6">
          <h1 className="text-2xl font-semibold text-white">Radio</h1>
          <p className="mt-1 text-sm text-white/45">
            Animateurs et tracklists. Déplie une station pour voir les morceaux.
          </p>
        </div>
        <RadioList />
      </main>
    </>
  )
}
