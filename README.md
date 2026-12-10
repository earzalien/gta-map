# GTA Map — carte interactive de Leonida

Carte personnelle de Grand Theft Auto VI : 5 465 lieux (bâtiments, commerces, hôtels,
transports…) placés sur les tuiles de [gtadb.org](https://map.gtadb.org), avec leur
équivalent réel quand il est connu.

Pas de compte, pas de publicité, pas de base de données : l'état utilisateur vit dans
`localStorage`, le reste est statique.

## Stack

| Brique | Choix |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| Styles | Tailwind CSS 4 |
| Carte | [OpenLayers](https://openlayers.org) 10 |
| Tuiles | raster XYZ, `{z}/{z},{y},{x}.jpg` (format gtadb) |
| Données | JSON statique, `public/data/places.json` |
| Icônes | `data/categories.json` → WebP générés par `sharp` |
| État | `localStorage` (`found`, `favorites`, réglages) |
| PWA | service worker écrit à la main + `app/manifest.ts` |
| Déploiement | Docker (image standalone) derrière nginx, tuiles servies à part |

## Démarrer

```bash
npm install
npm run data      # construit public/data/places.json depuis gtadb (cache .cache/)
npm run tiles     # télécharge les tuiles zoom 0..4 dans public/tiles (~14 Mo)
npm run dev
```

`npm run verify` assemble un niveau de zoom et dessine un point pour chaque lieu dans
`.cache/calibration.png` : c'est le moyen le plus rapide de vérifier que le calage
coordonnées ↔ tuiles est bon, sans navigateur.

## Le système de coordonnées

Tout est en **unités de jeu**, pas en lat/lng.

- Le monde fait **32 768 × 32 768 unités**, centré sur l'origine : `[-16384, +16384]`.
- Découpage **4 · 2^z** tuiles par côté, tuiles de 256 px.
- Résolution : `32768 / (4 · 2^z · 256)` = **32 unités/px au zoom 0**, 0,5 au zoom 6.
- Une tuile `(z, x, y)` couvre `west = x · tileUnits − 16384`, `north = 16384 − y · tileUnits`.

Ces constantes viennent de `maps.gtadb.org/maps3d.js` (`map3d6MapSize`, `map3d6MapZero`,
`tilesPerSide`). Elles sont regroupées dans `src/lib/map-config.ts` : c'est le seul fichier
à toucher si la géométrie change (autre jeu, autre jeu de tuiles).

**Piège** : l'ordre des indices dans le nom de fichier gtadb est `{z},{y},{x}` — y avant x.
Le gabarit d'URL par défaut le respecte ; si tu renommes les tuiles en `{z}/{x}/{y}.jpg`,
change `NEXT_PUBLIC_TILE_URL`.

## Icônes

Les marqueurs sont générés au build, pas à l'exécution :

```bash
npm run icons        # public/icons/markers/*.webp (78 fichiers, ~330 Ko)
npm run sheet        # planche de contrôle → .cache/iconsheet.png
```

- Référentiel unique : `data/categories.json` (libellé FR, glyphe Phosphor, famille).
  Une catégorie absente du référentiel retombe sur `building`.
- Couleur = **famille** (11), glyphe = **catégorie** (66) : lisible en un coup d'œil,
  contrairement à 66 couleurs distinctes.
- Glyphes `@phosphor-icons/core` (MIT) rasterisés par `sharp` en WebP 96 px (48 px CSS
  en @2x). Les fichiers sont versionnés : le build ne dépend d'aucun réseau.
- Taille à l'écran par palier de zoom (30 / 24 / 18 / 15 px), bâtiments réduits de 25 %.
- Les bâtiments non typés (~70 % des points) sont **masqués par défaut** : ils noient la
  carte aux zooms faibles. Le panneau permet de les réafficher.

**Licences des icônes** : Phosphor (MIT) — attribution en pied de page. Si tu ajoutes une
famille de glyphes (game-icons.net CC BY 3.0, Material Symbols Apache 2.0), l'attribution
doit être complétée.

## Arborescence du panneau

Trois niveaux, le niveau intermédiaire seulement quand un rail le justifie :

```
rail (11)  →  section (facultative)  →  catégorie (158)
```

- **Rail = « ce que je cherche »** : Lieux & bâti, Commerces, Restauration, Sorties &
  loisirs, Hébergement, Transports, À collectionner, Défis & cascades, Braquages & armes,
  Style & soins, Mes repères. Affiché en bande verticale à gauche du panneau.
- **Section** : uniquement pour les rails qui dépassent ~15 catégories — les cartes par
  ville (Vice City / Liberty / Los Santos / Divers), Objets / Médias pour les
  collectionnables, Routier / Commun / Véhicules pour les transports, Argent / Armes pour
  les braquages, Bâti / Institutions pour les lieux.
- **Filtre d'état** transversal, sous la recherche : `Tout · À faire · Faits · ★`. Il agit
  sur ce qui est *affiché sur la carte*, indépendamment du rail.
- La couleur d'un marqueur = sa **section** si elle existe, sinon son **rail**. Les cartes
  Vice City / Liberty / Los Santos ont donc chacune leur couleur.

Référentiel : `data/categories.json` (`rails`, `sections`, `categories`). Pour ajouter une
catégorie : une entrée avec `label`, `icon`, `rail` (+ `section` éventuelle), puis
`npm run icons`.

## Catalogue (véhicules, armes, radio)

```bash
npm run catalog     # extraction depuis les pages publiques + vignettes
npm run data        # places.json + catalog.json
```

- `data/private/catalog.json` : extraction brute (non versionnée).
- `public/data/catalog.json` : données servies à l'app (non versionné).
- `public/photos/{vehicles,weapons,radio}/*.webp` : vignettes (non versionnées,
  servies par `gta-tiles` sous `/photos/`).
- En image Docker, `CATALOG_SKIP_IMAGES=1` évite de les retélécharger.

## Pages

- `/` : la carte seule, plein écran. **Pas de pied de page** : l'attribution reste sur la
  carte (obligation CC BY) et le détail est sur une page dédiée.
- `/sources` : licences, attributions, marque.

## Interaction

- **Regroupement** : les marqueurs proches sont fusionnés en amas (46 px au niveau de
  l'État, 26 px au niveau de la ville, aucun au quartier). Un clic sur un amas zoome dessus.
  La distance est réévaluée à chaque `moveend`, pas à chaque frame.
- **Recherche** : insensible aux accents et à la casse, tous les mots doivent matcher
  (`hotel vice` → « Vice Regal Hotel »). `/` ou `Ctrl+K` place le curseur dans le champ,
  `Échap` ferme la fiche, `+` / `−` zooment.
- **Fiche lieu** : catégorie, équivalent réel, coordonnées copiables, trois lieux les plus
  proches (cliquables) avec leur distance.
- **Mesure** : bouton « Mesurer », deux clics, distance affichée en m/km.
  Convention : 1 unité de jeu = 1 m (le moteur de GTA travaille en mètres).
- **Persistance** : catégories visibles, trouvés, favoris et réglages en `localStorage`.
- **Panneau** : défilement par section (`scroll-snap` en proximité) avec en-têtes collants —
  un geste amène la section suivante, le geste inverse ramène la précédente.

## Comparatif « en jeu / réalité »

gtadb publie, pour chaque bâtiment, **deux photos** : `L<id>,ig.jpg` (capture en jeu) et
`L<id>,rl.jpg` (le bâtiment réel), sous CC BY 4.0, dans `map/photos/6/` du dépôt.

```bash
git clone --filter=blob:none --no-checkout https://github.com/rolux/gtadb.org ../gtadb-photos
cd ../gtadb-photos && git sparse-checkout set --no-cone '/map/photos/6/*' && git checkout
cd - && npm run photos        # vignettes WebP 480 px → public/photos/
```

- Sortie dans `public/photos/` : **non versionnée** et exclue de l'image Docker (trop
  volumineuse). En local, Next la sert ; en production, `gta-tiles` la monte en lecture
  seule sous `/photos/`.
- L'URL de base est `NEXT_PUBLIC_PHOTO_URL` (défaut `/photos/`, en prod
  `https://gtatile.ressegaire.com/photos/`).
- La fiche affiche deux vignettes (`thumb/`, 480 px) ; un clic ouvre une **lightbox**
  rendue par portail (`full/`, 1280 px, flèches ←/→, Échap). Les fichiers absents sont
  masqués silencieusement.
- Sync vers le serveur : `rsync -az --delete public/photos/ ubuntu@51.91.121.179:/home/ubuntu/gta-map/public/photos/`

## Suivi personnel

Aucun compte : tout est dans `localStorage`, sous le préfixe `gta-map:`.

| Clé | Contenu |
|---|---|
| `found` | lieux marqués trouvés |
| `favorites` | favoris |
| `notes` | notes libres par lieu |
| `custom-markers` | repères créés à la main (nom, catégorie, coordonnées) |
| `visible-categories` | filtres mémorisés |

- **Repères personnels** : bouton ⚲ puis un clic sur la carte. Nom, catégorie et
  coordonnées modifiables dans la fiche, suppression incluse.
- **Notes** : champ libre dans chaque fiche, enregistré à la frappe.
- **Progression** : bouton ◎ → trouvés par famille, favoris, nombre de repères.
- **Export / import JSON** : sauvegarde complète de l'état. À faire régulièrement,
  vider les données de navigation efface aussi la progression.

## CI

| Étape | Déclencheur | Contenu |
|---|---|---|
| Vérifications | PR vers `dev`/`main`, push sur `dev` | `npm ci`, lint, `lint:data`, build |
| Déploiement | push sur `dev` | SSH vers VPS3 → `remote-deploy.sh` |

Secrets du dépôt : `VPS_DEPLOY_KEY`, `VPS_HOST`, `VPS_USER`.

## Tests

```bash
npm run build && npm start &        # ou npm run dev
npm run smoke                       # 9 vérifications : données, mesure, repère, progression
CHROME_PATH=… npm run smoke https://gta.ressegaire.com
```

`scripts/smoke.mjs` pilote Chrome via `puppeteer-core` (dépendance de dev uniquement,
aucun navigateur téléchargé).

## Données

`scripts/build-places.mjs` convertit `map/data/6/landmarks.json` de gtadb en un format
compact, puis applique `data/overrides.json` (tes corrections, qui survivent aux mises à
jour gtadb) :

```json
{ "i": "L1", "n": "Vice Regal Hotel, Washington Beach", "c": "hotel", "x": 1409.4, "y": 2803.2, "r": "The Ritz-Carlton Bal Harbour, …" }
```

- `i` identifiant stable (sert aux liens `#loc=L1` et au `localStorage`)
- `c` catégorie (déduite des tags, `building` par défaut)
- `x`, `y` coordonnées en unités de jeu
- `r` équivalent réel (facultatif)

Pour ajouter tes propres points, passe par `data/overrides.json` (jamais par
`public/data/places.json`, qui est régénéré) :

```json
{
  "L2367": { "c": "bar", "n": "Nom corrigé" },
  "perso-1": { "n": "Ma planque", "c": "safehouse", "x": 1200, "y": 2400 }
}
```

### Compléter les données (collectibles, cascades…)

gtadb ne contient **que des bâtiments** : ni cartes à collectionner, ni cascades, ni
météorites. Ces collections se construisent à la main dans `data/extra/` (un JSON par
collection, format décrit dans `data/extra/README.md`).

Boucle de capture, depuis le téléphone en jouant :

1. bouton **⚲** → clic sur le lieu, catégorie et nom ;
2. panneau **◎** → « Exporter mes données » ;
3. sur le poste : `npm run extra:import ~/Downloads/gta-map-<date>.json --file cartes` ;
4. `npm run data && npm run lint:data`, puis commit — les repères deviennent des
   données de la carte.

`npm run lint:data` contrôle le jeu de données avant publication : identifiants dupliqués,
coordonnées hors monde, catégories inconnues, noms vides, doublons à moins de 8 unités.
Il sort en erreur (exit 1) sur les cas bloquants.

Libellés et couleurs des catégories : `src/lib/places.ts` (`LABELS`, `PALETTE`).

## PWA (hors ligne réel)

- **Télécharger une zone** : bouton ◎ → « Télécharger cette zone ». Le service worker met
  en cache les tuiles de la vue courante du zoom 0 au zoom quartier (plafond 3 000 tuiles,
  ~30 Mo). La progression s'affiche dans le panneau.
- **Cache** : `public/sw.js`, plafond de 5 000 tuiles (~250 Mo). Navigation réseau-d'abord,
  données en stale-while-revalidate, assets hachés en cache-first.
- **Hors ligne** : l'app, les 5 465 lieux et les tuiles déjà vues restent disponibles ;
  un badge « Hors ligne » s'affiche.
- **iOS** : Safari n'expose pas `beforeinstallprompt`, un encart explique
  « Partager → Sur l'écran d'accueil » (mémorisé après fermeture).
- Après une modification des stratégies, incrémenter `VERSION` dans `public/sw.js`.

## PWA

- `public/sw.js` : navigation réseau-d'abord, `/_next/static` en cache-first,
  `/data/*.json` en stale-while-revalidate, tuiles en cache-first avec plafond de
  2 500 tuiles (~100 Mo) pour ne pas saturer le quota du navigateur.
- `src/app/manifest.ts` : manifeste généré par Next.
- `src/components/pwa/PwaRegister.tsx` : enregistrement du service worker et bouton
  « Installer l'application » via `beforeinstallprompt`.
- Le service worker **n'est enregistré qu'en production** (`NODE_ENV === 'production'`),
  pour éviter de cacher des assets pendant le développement.

Après une mise à jour de la stratégie de cache, incrémente `VERSION` dans `public/sw.js` :
les anciens caches sont supprimés à l'activation.

## Déploiement sur VPS3 (OVH, Traefik)

Cible réelle : `51.91.121.179`, user `ubuntu`, Traefik v3 en file provider, réseau
`traefik-prod`, structure `/home/ubuntu/<app>/deploy/` + `.env.prod` à la racine.

### 1. DNS (Cloudflare, zone ressegaire.com)

| Nom | Type | Valeur | Proxy |
|---|---|---|---|
| `gta` | A | `51.91.121.179` | ✅ |
| `gtatile` | A | `51.91.121.179` | ✅ |

Les certificats sont émis par Traefik (Let's Encrypt, HTTP-01) au premier hit — le DNS doit
résoudre **avant** de démarrer les conteneurs.

### 2. Tuiles

```bash
cd /home/ubuntu/gta-map
bash scripts/fetch-tiles.sh 6 ./tiles   # zoom 0..6, ~1 Go
```

Le script fait un `git clone --filter=blob:none --no-checkout` du dépôt gtadb puis copie
`maps/tiles/6/day/{0..N}/*.jpg` dans `tiles/{z}/`. Les noms de fichiers sont conservés
(`{z},{y},{x}.jpg`), donc le gabarit d'URL par défaut reste valide. Le dossier `tiles/` est
monté en lecture seule dans le conteneur `gta-tiles`.

### 3. Application + tuiles

```bash
cd /home/ubuntu/gta-map
cat > .env.prod <<'EOF'
NEXT_PUBLIC_TILE_URL=https://gtatile.ressegaire.com/{z}/{z},{y},{x}.jpg
EOF
chmod 600 .env.prod

cd deploy
docker compose -f docker-compose.prod.yml --env-file ../.env.prod up -d --build
```

> `NEXT_PUBLIC_TILE_URL` est **figé au build**. Changer d'URL de tuiles impose
> `up -d --build`, pas un simple redémarrage.

### 4. Traefik

```bash
sudo cp deploy/traefik/gta.yml /home/ubuntu/docker/traefik/dynamic/gta.yml
sudo /usr/local/bin/fim-check.sh --update     # sinon alerte FIM à 00:15
```

Traefik recharge seul (`watch: true`). Vérifier :

```bash
curl -sI https://gta.ressegaire.com | head -3
curl -sI "https://gtatile.ressegaire.com/0/0,1,1.jpg" | grep -i "access-control\|content-type"
```

### Mise à jour

Automatique : chaque merge sur `dev` déclenche GitHub Actions
(`.github/workflows/ci.yml` → lint, `lint:data`, build, puis déploiement SSH).

Le déploiement passe par `deploy/remote-deploy.sh` (verrou `flock`, `git reset --hard
origin/dev`, rebuild compose), journal dans `/home/ubuntu/gta-map-deploy.log`.

La clé SSH de la CI est restreinte dans `authorized_keys` par
`command="/home/ubuntu/gta-map/deploy/remote-deploy.sh"` : elle ne peut lancer que ce
script. Révocation :

```bash
grep -v 'github-actions@gta-map' ~/.ssh/authorized_keys > /tmp/ak && mv /tmp/ak ~/.ssh/authorized_keys
```

Manuel, si besoin :

```bash
cd /home/ubuntu/gta-map && git pull
cd deploy && docker compose -f docker-compose.prod.yml --env-file ../.env.prod up -d --build
```

### Santé

`GET https://gta.ressegaire.com/api/health` → `{status, app, uptime, time}`, `no-store`.
À brancher sur Stats / le watchdog VPS2 comme les autres sites.

### Sans Docker (autre VPS, nginx hôte)

```bash
npm ci && NEXT_PUBLIC_TILE_URL='…' npm run build
PORT=3000 node .next/standalone/server.js
```

(`public/` et `.next/static/` copiés à côté de `server.js`, comme dans le Dockerfile.)

## Licences

- **Données et tuiles** : gtadb.org et contributeurs, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  L'attribution est affichée sur la carte et en pied de page — elle doit le rester.
- **Code** : le tien.
- Grand Theft Auto VI appartient à Rockstar Games / Take-Two. Projet de fans non officiel.

## Structure

```
src/
  app/               page, layout, manifest, styles
  components/map/    MapShell (état + UI), MapCanvas (OpenLayers), CategoryPanel
  components/pwa/    enregistrement du service worker + bouton d'installation
  lib/               map-config (géométrie), places (types/catégories), store (localStorage)
public/
  data/places.json   lieux (généré)
  tiles/             tuiles locales de dev (ignorées par git)
  sw.js, offline.html, icons/
scripts/             build-places, fetch-tiles, gen-icons, verify-calibration
deploy/            compose prod, tiles.conf, traefik/gta.yml
```

## Volontairement absent

- **Comptes / auth** : rien à administrer, rien à fuiter.
- **SQLite** : inutile ici. L'état est par navigateur et les lieux sont immuables ; une base
  n'apporterait qu'un serveur à maintenir. Si un jour tu veux retrouver tes marques sur
  plusieurs appareils, la voie minimale est une route `api/state` + SQLite côté serveur,
  protégée par un jeton partagé (pas de comptes) — le module `src/lib/store.ts` est écrit
  pour qu'on puisse lui ajouter un backend sans toucher aux composants.
- **Publicité / analytics**.
