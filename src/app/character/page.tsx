import type { Metadata } from 'next'
import SiteHeader from '@/components/SiteHeader'
import { CharacterGrid } from '@/components/guides/GuideBlocks'

export const metadata: Metadata = {
  title: 'Personnages — Carte GTA VI',
  description: 'Jason, Lucia et le casting secondaire confirmé de GTA VI.',
  robots: { index: false, follow: false },
}

export default function CharacterPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-16">
        <h1 className="text-2xl font-semibold text-white">Personnages</h1>
        <p className="mt-1 mb-6 text-sm text-white/45">
          Les deux protagonistes jouables et le casting secondaire confirmé.
        </p>
        <CharacterGrid />
      </main>
    </>
  )
}
