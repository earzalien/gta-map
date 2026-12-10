import type { Metadata } from 'next'
import SiteHeader from '@/components/SiteHeader'
import WeaponBrowser from '@/components/catalog/WeaponBrowser'

export const metadata: Metadata = {
  title: 'Armes — Carte GTA VI',
  description: 'Armes de GTA VI : catégorie, marque et dégâts.',
  robots: { index: false, follow: false },
}

export default function WeaponPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1">
        <div className="px-4 pt-6">
          <h1 className="text-2xl font-semibold text-white">Armes</h1>
          <p className="mt-1 text-sm text-white/45">
            Classées par dégâts. Les emplacements sur la carte sont dans la catégorie « Armes
            uniques ».
          </p>
        </div>
        <WeaponBrowser />
      </main>
    </>
  )
}
