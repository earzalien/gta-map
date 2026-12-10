import Link from 'next/link'
import type { Metadata } from 'next'
import SiteHeader from '@/components/SiteHeader'

export const metadata: Metadata = {
  title: 'Sources et licences — Carte GTA VI',
  description:
    'Origine des données, des tuiles et des photos de la carte GTA VI, avec les licences associées.',
  robots: { index: false, follow: false },
}

const LIENS = {
  gtadb: 'https://map.gtadb.org',
  gtadbRepo: 'https://github.com/rolux/gtadb.org',
  ccby: 'https://creativecommons.org/licenses/by/4.0/',
  phosphor: 'https://phosphoricons.com',
  phosphorLicence: 'https://github.com/phosphor-icons/core/blob/main/LICENSE',
  openlayers: 'https://openlayers.org',
}

export default function SourcesPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-4 py-10 text-sm leading-relaxed text-white/70">
      <Link href="/" className="text-xs text-white/40 hover:text-white">
        ← Retour à la carte
      </Link>

      <h1 className="mt-4 text-2xl font-semibold text-white">Sources et licences</h1>
      <p className="mt-2 text-white/50">
        Cette carte assemble trois jeux de données d&apos;origines différentes. Les licences
        ci-dessous sont celles des sources ; elles doivent rester visibles avec la carte.
      </p>

      <section className="mt-8">
        <h2 className="text-base font-semibold text-white">Tuiles de carte</h2>
        <p className="mt-2">
          Fond de carte « day » de{' '}
          <a className="underline" href={LIENS.gtadb} target="_blank" rel="noopener noreferrer">
            gtadb.org
          </a>{' '}
          et ses contributeurs, publié dans le{' '}
          <a
            className="underline"
            href={LIENS.gtadbRepo}
            target="_blank"
            rel="noopener noreferrer"
          >
            dépôt GitHub
          </a>
          . Licence{' '}
          <a className="underline" href={LIENS.ccby} target="_blank" rel="noopener noreferrer">
            CC BY 4.0
          </a>
          . Les images sont inchangées, seule l&apos;arborescence des fichiers a été adaptée.
        </p>
      </section>

      <section className="mt-6">
        <h2 className="text-base font-semibold text-white">Lieux et comparatif photo</h2>
        <p className="mt-2">
          Les bâtiments, leur position et leur équivalent réel proviennent de gtadb.org (même
          licence CC BY 4.0). Les photos « en jeu / réalité » sont les paires{' '}
          <code className="rounded bg-white/10 px-1">L&lt;id&gt;,ig.jpg</code> et{' '}
          <code className="rounded bg-white/10 px-1">L&lt;id&gt;,rl.jpg</code> du même dépôt,
          redimensionnées en WebP.
        </p>
        <p className="mt-2">
          Attribution demandée par la licence : « GTA VI Landmarks Data (CC BY 4.0) —{' '}
          <a className="underline" href={LIENS.gtadb} target="_blank" rel="noopener noreferrer">
            map.gtadb.org
          </a>
          ».
        </p>
      </section>

      <section className="mt-6">
        <h2 className="text-base font-semibold text-white">Compléments de lieux</h2>
        <p className="mt-2">
          Les collections (cartes à collectionner, cascades, événements, commerces) complètent
          le fond gtadb. Elles sont conservées hors du dépôt public et ne sont pas
          redistribuées.
        </p>
      </section>

      <section className="mt-6">
        <h2 className="text-base font-semibold text-white">Logiciels et icônes</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <a className="underline" href={LIENS.openlayers} target="_blank" rel="noopener noreferrer">
              OpenLayers
            </a>{' '}
            — BSD 2-Clause (moteur de carte).
          </li>
          <li>
            <a className="underline" href={LIENS.phosphor} target="_blank" rel="noopener noreferrer">
              Phosphor Icons
            </a>{' '}
            —{' '}
            <a
              className="underline"
              href={LIENS.phosphorLicence}
              target="_blank"
              rel="noopener noreferrer"
            >
              MIT
            </a>{' '}
            (glyphes des marqueurs et du menu).
          </li>
        </ul>
      </section>

      <section className="mt-6 border-t border-white/10 pt-6">
        <h2 className="text-base font-semibold text-white">Marque</h2>
        <p className="mt-2">
          Grand Theft Auto VI, son univers et tous les noms associés appartiennent à Rockstar
          Games et Take-Two Interactive. Ce site est un projet de fans non officiel, sans
          affiliation ni approbation.
        </p>
      </section>

      <p className="mt-8 text-xs text-white/30">
        Tes marques « trouvé », tes favoris, tes notes et tes repères restent dans ton
        navigateur : aucune donnée personnelle n&apos;est envoyée.
      </p>
      </main>
    </>
  )
}
