import type { Metadata } from 'next'
import SiteHeader from '@/components/SiteHeader'
import MissionList from '@/components/guides/MissionList'

export const metadata: Metadata = {
  title: 'Missions — Carte GTA VI',
  description: 'Toutes les missions de GTA VI dans l’ordre de l’histoire, chapitre par chapitre.',
  robots: { index: false, follow: false },
}

export default function MissionPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 pt-6">
        <div className="mx-auto w-full max-w-4xl px-4">
          <h1 className="text-2xl font-semibold text-white">Missions</h1>
          <p className="mt-1 text-sm text-white/45">
            Chapitre par chapitre, avec le point de départ et un lien vers la carte.
          </p>
        </div>
        <MissionList />
      </main>
    </>
  )
}
