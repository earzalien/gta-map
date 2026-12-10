import type { Metadata } from 'next'
import SiteHeader from '@/components/SiteHeader'
import { RegionList } from '@/components/guides/GuideBlocks'

export const metadata: Metadata = {
  title: 'Régions — Carte GTA VI',
  description: 'Les six régions confirmées de Leonida : Vice City, Keys, Grassrivers, Kalaga, Port Gellhorn, Ambrosia.',
  robots: { index: false, follow: false },
}

export default function RegionPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-16">
        <h1 className="text-2xl font-semibold text-white">Régions</h1>
        <p className="mt-1 mb-6 text-sm text-white/45">
          Les six régions confirmées de Leonida, avec leur inspiration réelle.
        </p>
        <RegionList />
      </main>
    </>
  )
}
