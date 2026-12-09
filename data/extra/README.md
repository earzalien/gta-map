# Compléments de données

gtadb.org ne contient que des **bâtiments et leur équivalent réel** : il n'y a ni
cartes à collectionner, ni cascades, ni météorites. Ces collections se construisent
à la main, ici.

Un fichier JSON par collection, au format :

```json
[
  { "n": "Carte NINE1NINE #1", "c": "collectible-card", "x": -1234.5, "y": 678.9 },
  { "n": "Cascade du pont de Leonida", "c": "stunt-jump", "x": 1200, "y": -400 }
]
```

Champs : `n` (nom), `c` (catégorie du référentiel `data/categories.json`), `x`/`y`
(coordonnées de jeu), `i` (identifiant stable, facultatif), `r` (équivalent réel,
facultatif). Le build fusionne tous les `*.json` de ce dossier ; les identifiants
en doublon sont ignorés.

## Boucle de capture

1. Dans l'application, bouton **⚲** puis un clic sur le lieu : le repère est créé.
2. Choisir la bonne catégorie, donner un nom, ajouter une note.
3. Panneau **◎** → « Exporter mes données ».
4. Sur le poste :

   ```bash
   npm run extra:import ~/Downloads/gta-map-2026-12-09.json
   ```

   Le script convertit les repères personnels en collection et met à jour un
   fichier de `data/extra/`, sans doublon.
5. `npm run data && npm run lint:data` puis commit : les repères deviennent des
   données de la carte, visibles partout.
