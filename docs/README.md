# Site guide des TP Web Services

Le cours « Connecter un frontend à un backend » (9 étapes), puis les TP pas à pas :
XML-RPC avec React, JSON-RPC avec Vue, gRPC avec Angular, et SOAP avec Svelte, construit fichier par fichier
avec tout le code expliqué (30 étapes).
Même présentation que le [codelab Spring Boot](https://massaly2609.github.io/codelab-spring-boot-uasz/).

## L'ouvrir

- **Sur son PC** : double-cliquer sur `index.html` (garder le dossier `captures/` à côté).
  Ou bien, pour l'avoir sur `http://localhost:8765`, lancer dans ce dossier `docs` :

  ```powershell
  python -m http.server 8765
  ```

- Seules les polices viennent d'internet ; hors ligne, le navigateur prend des polices de remplacement.

## Le mettre en ligne avec GitHub Pages

Le dossier `docs/` est prêt : `index.html`, chemins relatifs, et un fichier vide `.nojekyll`.
Sur GitHub, dans le dépôt : **Settings → Pages** → *Deploy from a branch*, branche **main**, dossier **/docs**.
Le site sera alors à `https://massaly2609.github.io/web-services-uasz/`.

## Ce que contient le dossier

| Élément | Rôle |
|---|---|
| `index.html` | le site complet, généré : **ne pas le modifier à la main** |
| `captures/` | les captures, converties en JPEG par `build.py` |
| `source/guide.html` | le texte des étapes, le style et le script : c'est ici qu'on écrit |
| `source/build.py` | le générateur : colore le code, dessine les schémas, fabrique `index.html` |
| `consignes-exposes.md` | les consignes des exposés (sans lien avec le site) |

## Modifier une étape

1. Écrire dans `source/guide.html`. Chaque étape est une
   `<section class="step" data-step="N" data-part="cours|xmlrpc|jsonrpc|grpc|soap" data-title="..." data-min="...">`.
   Les parties (titre, couleur) sont définies dans `PARTS`, en haut de `build.py`.
2. Régénérer le site :

   ```powershell
   cd source
   python build.py
   ```

Marqueurs reconnus par `build.py` :

| Marqueur | Effet |
|---|---|
| `<!--CODE path="02-json-rpc/..." lang="ts" lines="10-40"-->` | insère le fichier tel qu'il est dans le dépôt (`lines` : un extrait seulement) |
| `<!--SNIP lang="..." title="..."-->texte<!--/SNIP-->` | bloc de code écrit directement dans la page |
| `<!--DIAGRAM name="archi"-->` | schéma dessiné à la main, en SVG (liste dans `DIAGRAMS`) |
| `<!--IMG src="captures/..." alt="..." caption="..."-->` | capture avec sa légende |

Langages colorés : `java`, `ts`, `proto`, `xml`, `json`, `properties`, `yaml`, `http`, `powershell`, `log`, `text`.

Comme le code vient directement des projets, il suffit de corriger un projet puis de relancer `build.py` :
le site affiche toujours le code qui tourne. Les exemples de réponses (XML-RPC, JSON-RPC, SOAP) ont été
relevés sur les serveurs en marche, le 5 décembre 2026.
