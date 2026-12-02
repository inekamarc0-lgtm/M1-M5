# Architecture (état : jalon M5)

Principe : le cœur (domaine + cas d'usage) ne connaît aucun fournisseur ni
framework. Il parle à des **ports**. Les adaptateurs sont branchés par
`server.js` (racine de composition). Les dépendances vont toujours vers le cœur.

## Fichiers du serveur
| Fichier | Rôle |
|---|---|
| `server.js` | Racine de composition : crée adaptateurs + cas d'usage, démarre |
| `server/domain/ports.js` | Contrats, `HttpErr`, liste des unités de temps, validation |
| `server/application/get-chart.js` | Cas d'usage : graphique |
| `server/application/get-quotes.js` | Cas d'usage : cotations multiples (échecs partiels) |
| `server/application/search-symbols.js` | Cas d'usage : recherche |
| `server/adapters/out/market/yahoo.js` | Adaptateur Yahoo (seul à connaître son format) |
| `server/adapters/out/market/breaker.js` | Disjoncteur : après un refus du fournisseur, plus AUCUNE requête vers lui pendant 60 s, 2 min… (max 5 min) |
| `server/adapters/out/cache/memory-cache.js` | Cache + partage des requêtes simultanées |
| `server/adapters/in/http/routes-api.js` | Routes `/api/*` |
| `server/adapters/in/http/static.js` | Fichiers de `public/` |
| `server/adapters/in/http/ratelimit.js` | Limiteur par IP |
| `server/adapters/in/http/pwa.js` | Sert `/service-worker.js` : injecte la version + la liste des fichiers de `public/` |
| `server/adapters/in/http/respond.js` | Réponses JSON communes |
| `server/config/config.js` | Variables d'environnement |
| `server/tests/*` | Faux Yahoo, test de contrat, tests M1 (serveur) et M2 (logique du navigateur) |

## Unités de temps (identifiants partout)
`1m 5m 15m 30m 1h 4h 1d 1w`

## Tests
- `node server/tests/run-m1.js` : serveur complet avec un faux Yahoo.
- `node server/tests/run-m2.js` : logique pure du navigateur (échelles, zoom, fusion).
- `node server/tests/run-m3.js` : PWA côté serveur (service worker, manifeste, icônes).
- `node server/tests/run-m4.js` : formats, échelles log/%, échelle manuelle, compression, registre des types.
- `node server/tests/run-breaker.js` : le disjoncteur (aucune requête vers Yahoo pendant la pause).
- `node server/tests/run-m5.js` : dessins (temps↔barre, distances, outils, magasin, annuler/rétablir, poignées).

## Dessins (jalon M5)
Un dessin = `{ uid, type, pts:[{t (ms), p (prix)}], style, locked, hidden, vis:['min','hr','day'] }`.
Les points sont ancrés sur le **temps** (jamais sur un indice de barre) : ils restent au bon endroit
quand on change d'unité. Stockage : `gt.drawings.<symbole>` (localStorage), par actif.

| Fichier (`public/js/drawings/`) | Rôle |
|---|---|
| `coords.js` | écran ↔ (temps, prix), aimant OHLC |
| `hit.js` | distances toucher ↔ formes |
| `tools.js` | liste des 14 outils, icônes, style par défaut mémorisé |
| `shapes.js`, `shapes-box.js` | UNE forme par type : `draw`, `hit`, poignées (ajouter un outil = ajouter une forme + une ligne dans `tools.js`) |
| `store.js` | magasin, annuler/rétablir, visibilité par groupe d'unités, `onChange` |
| `draw-render.js` | dessine dessins + brouillon + poignées (appelé par `chart/render.js`) |
| `draw-create.js` | création (glisser, deux appuis, ligne brisée) |
| `draw-edit.js` | sélection, déplacement, poignées |
| `draw-input.js` | aiguillage des gestes ; branché AVANT `interaction.js` |
| `ui/toolbox.js`, `floating-toolbar.js`, `draw-style.js`, `drawings-list.js` | barre latérale ✎, barre flottante, feuille de style, liste |

Ordre des scripts : `drawings/*` après `chart/interaction.js`, `ui/floating-toolbar … toolbox` après `ui/settings.js`.

## Ajouter un type de graphique
1 fichier dans `public/js/chart/renderers/` qui fait `GT.renderers.<id> = { label, priceRange(bars, from, to), draw(ctx, panneau, from, to) }`
+ 1 ligne `<script>` dans `index.html` (après `candles.js`). Il apparaît tout seul dans le sélecteur.
- `node server/tests/contract-market.js real` : contrat avec le vrai Yahoo.

## Symptôme → fichier à ouvrir
| Symptôme | Fichier |
|---|---|
| Mauvaises barres / décimales / 4 h | `adapters/out/market/yahoo.js` |
| Une route répond mal, mauvais code HTTP | `adapters/in/http/routes-api.js` |
| « Symbole invalide », règles de validation | `domain/ports.js` |
| Trop de requêtes (429 « Trop de requêtes ») | `adapters/in/http/ratelimit.js`, variable `RATE_LIMIT` |
| Données périmées ou trop de requêtes vers Yahoo | `adapters/out/cache/memory-cache.js`, durées dans `yahoo.js` |
| Page ou fichier introuvable | `adapters/in/http/static.js` |
| Démarrage : « Cannot find module » | chemin ou nom de fichier mal saisi sur GitHub |

## Navigateur (public/)
Un seul objet global : `GT` (créé par `core/util.js`). Chaque module s'y accroche
(`GT.pwa`, `GT.storage`, `GT.api`, `GT.bars`, `GT.scale`, `GT.axes`, `GT.render`, `GT.Panel`,
`GT.interaction`, `GT.live`, `GT.sheets`, `GT.settings`, `GT.topbar`, `GT.format`, `GT.agg`,
`GT.overlays`, `GT.renderers`). Aucun autre
nom global. Les scripts se chargent dans cet ordre (voir `index.html`) :

`core/util` → `core/storage` → `data/api` → `data/bars` → `chart/scale` → `chart/format` →
`chart/pixel-agg` → `renderers/candles` → `renderers/line` → `renderers/area` → `renderers/bars` →
`chart/axes` → `chart/overlays` → `chart/render` → `chart/panel` → `chart/interaction` →
`data/live` → `ui/sheets` → `ui/settings` → `ui/topbar` → `pwa-register` → `main`
(l'ordre des renderers = l'ordre du sélecteur ; `area` et `bars` réutilisent `line` et `candles`)

| Fichier | Rôle |
|---|---|
| `js/core/util.js` | Objet `GT`, liste des unités, petits outils, saisie rapide EUR/USD |
| `js/core/storage.js` | SEUL accès à localStorage (clés `gt.*`) |
| `js/data/api.js` | SEUL fichier qui connaît les routes `/api/*` |
| `js/data/bars.js` | Fusion des barres temps réel |
| `js/data/live.js` | UNE minuterie de 5 s pour toute l'appli |
| `js/chart/scale.js` | Géométrie, bornes `BW_MIN`/`BW_MAX`, échelles auto/log/%, échelle manuelle, graduations |
| `js/chart/format.js` | Formats : prix, abréviations K/M/B, zéros inutiles, %, volume, dates |
| `js/chart/pixel-agg.js` | Compression extrême : agrégation par colonne de pixels (< 2 px/barre) |
| `js/chart/axes.js` | Axe des prix (largeur toujours sur le texte complet) et axe des dates |
| `js/chart/overlays.js` | Volumes, dernier prix, légende O/H/L/C, viseur |
| `js/chart/render.js` | Chef d'orchestre du dessin (requestAnimationFrame) |
| `js/chart/panel.js` | État d'un panneau + chargement |
| `js/chart/interaction.js` | Doigt, pincement, molette, axe des dates, axe des prix, appui long (viseur), double appui |
| `js/chart/renderers/*.js` | Un type de graphique par fichier : `candles` (bougies), `line`, `area`, `bars` |
| `js/ui/settings.js` | Réglages (type, échelle, options, police 5–16) : `GT.settings.apply()` est l'unique point de changement |
| `js/ui/sheets.js` | Feuilles modales : recherche d'actif, liste de choix, feuille générique |
| `js/ui/topbar.js` | Barre haute : actif, unités, type, réglages, voyant de connexion |
| `js/pwa-register.js` | Enregistre le service worker, recharge quand une nouvelle version prend la main |
| `js/main.js` | Assemble et démarre |
| `manifest.json` | Manifeste PWA (nom, icônes, couleurs) |
| `service-worker.js` | Modèle du service worker (marqueurs remplacés par le serveur ; ne jamais le modifier pour ajouter un fichier) |
| `icons/*.png` | Icônes 192/512 (normales et « maskable ») + icône iOS |

| Symptôme (navigateur) | Fichier |
|---|---|
| Page blanche | un bandeau rouge en bas dit quel fichier manque (`js/boot-guard.js`) ; sinon un nom global déclaré deux fois |
| « Limite atteinte / nouvel essai dans N s » | normal : Yahoo refuse, l'appli attend (`chart/panel.js` noteFailure, `server/.../breaker.js`) ; variable Render `COOLDOWN_S` (0 = désactivé) |
| Geste qui ne répond pas / zoom bizarre | `chart/interaction.js`, `chart/scale.js` |
| Bougies mal placées ou mal dessinées | `chart/render.js`, `chart/renderers/candles.js` |
| Dates ou prix de l'axe | `chart/axes.js` |
| Rien ne se met à jour toutes les 5 s | `data/live.js`, `chart/panel.js` (refreshLive) |
| Dernier actif non mémorisé | `core/storage.js`, `main.js` |
| Un réglage ne s'applique pas | `ui/settings.js` (apply), `chart/render.js` |
| Échelle log / % / manuelle bizarre | `chart/scale.js`, `chart/axes.js` (graduations), `chart/interaction.js` (axe des prix) |
| Prix mal écrit (K/M/B, zéros) | `chart/format.js` |
| Viseur, légende, volumes, dernier prix | `chart/overlays.js` |
| Un outil ne crée rien / mauvais geste | `drawings/draw-create.js`, `drawings/draw-input.js` |
| Dessin au mauvais endroit | `drawings/coords.js`, `data/bars.js` (timeMap) |
| Dessin impossible à sélectionner / déplacer | `drawings/draw-edit.js`, `drawings/hit.js`, la forme dans `shapes*.js` |
| Dessin perdu au rechargement | `drawings/store.js` (clé `gt.drawings.<symbole>`) |
| Barre d'outils ou barre flottante | `ui/toolbox.js`, `ui/floating-toolbar.js`, `css/drawings.css` |
| Lenteur avec beaucoup de barres | `chart/pixel-agg.js`, le renderer concerné |

## PWA — comment ça se met à jour
1. Tu pousses un commit sur GitHub ; Render redéploie et fournit `RENDER_GIT_COMMIT`.
2. Le serveur injecte cette version dans `/service-worker.js` : le navigateur voit un nouveau service worker.
3. Il précache tous les fichiers de `public/`, supprime les anciens caches, prend la main.
4. `pwa-register.js` recharge la page une fois (jamais à la toute première installation).
5. L'application vérifie à l'ouverture et toutes les 30 min. Hors ligne : la page s'ouvre depuis le cache ; `/api/` n'est jamais mis en cache.

| Symptôme (PWA) | Fichier |
|---|---|
| L'appli installée n'affiche pas ma modification | vérifier que Render a fini le déploiement, puis fermer/rouvrir l'appli ; sinon `service-worker.js` / `adapters/in/http/pwa.js` |
| « Installer l'application » absent | `manifest.json`, icônes présentes dans `public/icons/` |
| Un fichier manque hors ligne | il n'est pas dans `public/` (la liste est automatique) |
