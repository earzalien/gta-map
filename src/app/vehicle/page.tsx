import type { Metadata } from 'next'
import SiteHeader from '@/components/SiteHeader'
import VehicleBrowser from '@/components/catalog/VehicleBrowser'

export const metadata: Metadata = {
  title: 'Véhicules — Carte GTA VI',
  description: 'Liste des véhicules de GTA VI : marque, classe, inspiration réelle et notes.',
  robots: { index: false, follow: false },
}

export default function VehiclePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1">
        <div className="px-4 pt-6">
          <h1 className="text-2xl font-semibold text-white">Véhicules</h1>
          <p className="mt-1 text-sm text-white/45">
            Marque, classe, inspiration réelle et notes de conduite. Les modèles sans photo n’en
            ont pas encore côté source.
          </p>
        </div>
        <VehicleBrowser />
      </main>
    </>
  )
}
