# Présentation de l'exposé gRPC

Diaporama **LaTeX Beamer** (16:9) de l'exposé gRPC — Medoune MASSALY & Alioune DIOUF, 9 décembre.

| Fichier | Usage |
| --- | --- |
| [`expose-grpc.pdf`](expose-grpc.pdf) | **À projeter** : 39 diapos, dont 9 animées étape par étape (108 pages au total) |
| [`expose-grpc-handout.pdf`](expose-grpc-handout.pdf) | Version polycopié : une page par diapo, état final des animations (à imprimer ou à envoyer) |
| [`expose-grpc.pptx`](expose-grpc.pptx) | **Version PowerPoint courte** : 15 diapos, l'exposé en 20 min puis le TP, et les [références](#références) cliquables. Notes de l'orateur sous chaque diapo |
| `powerpoint/` | Générateur du PowerPoint (`npm install` puis `npm run build`) : style du client Angular, polices Segoe UI et Consolas |
| `expose-grpc.tex` | Source des diapos |
| `beamerthemegrpc.sty` | Thème (couleurs du client Angular, police IBM Plex, schémas TikZ) |
| `figures/` | Captures réelles du client Angular |

## Projeter

Ouvrir `expose-grpc.pdf` en **plein écran** (Adobe Reader, SumatraPDF, Edge, Chrome…) et avancer avec
→ ou la barre d'espace : chaque appui fait progresser l'animation en cours (paquet qui se déplace,
étape suivante, légende qui change).

Diapos animées : rappel RPC, architecture, **le voyage d'un appel** (9 étapes), Protobuf octet par
octet, réponse et erreur, **HTTP/2 et multiplexage**, **les 4 types d'appels**, **le streaming
`Suivre()`**, **gRPC-Web**, **les couches de sécurité**, génération de code, déroulé de la démo.

## Compiler

```bash
latexmk -pdf expose-grpc.tex            # ou : pdflatex expose-grpc.tex (deux fois)
latexmk -pdf expose-grpc-handout.tex    # version polycopié
```

Paquets utilisés (tous présents dans MiKTeX / TeX Live) : beamer, tikz, pgfplots, tcolorbox,
listings, plex-sans, plex-mono, fontawesome5, qrcode, babel-french.

## Plan (conforme à `Exposé/Plan`)

| # | Partie | Diapos | Durée indicative |
| --- | --- | --- | --- |
| 1 | Introduction du web service | RPC, gRPC en une phrase, historique, utilisateurs | 4 min |
| 2 | Fonctionnement (format, requêtes / réponses) | architecture, voyage d'un appel, Protobuf, requête, réponse, HTTP/2, 4 types d'appels, streaming, erreurs | 9 min |
| 3 | Langage de définition (IDL) | `.proto`, types, génération de code, évolution, comparaison des IDL | 4 min |
| 4 | Avantages et inconvénients | avantages, inconvénients, gRPC-Web, quand choisir gRPC | 4 min |
| 5 | Sécurité | couches de sécurité, métadonnées et intercepteur, bonnes pratiques | 3 min |
| 6 | Tableau comparatif | 6 web services, mesure réelle XML-RPC / JSON-RPC / gRPC | 3 min |
| 7 | TP et démonstration | architecture, code serveur et client, Postman, captures, démo, consignes du TP | 10 min |
| 8 | Conclusion | à retenir, questions, références | 2 min |

Suggestion de répartition (à ajuster entre vous) : une personne présente les parties 1 à 3, l'autre
les parties 4 à 6, et la démonstration (partie 7) se fait à deux — l'un manipule Postman, l'autre
le navigateur, pour montrer le flux `Suivre()` en direct.

## Chiffres cités

Toutes les tailles viennent de mesures réelles sur nos serveurs (`rechercher(1)`, corps HTTP) :
XML-RPC 149 / 561 octets, JSON-RPC 73 / 149, gRPC 7 / 56 ; la personne *DIOP Amadou* fait
51 octets en Protobuf contre 117 en JSON.

## Références

Liens vérifiés le 5 décembre 2026. **(FR)** = en français, sinon en anglais.

### Comprendre : la documentation officielle

- [Introduction à gRPC](https://grpc.io/docs/what-is-grpc/introduction/) : grpc.io, le point de départ
- [Concepts de base : les 4 types d'appels, les délais, l'annulation](https://grpc.io/docs/what-is-grpc/core-concepts/) : grpc.io
- [Le langage proto3](https://protobuf.dev/programming-guides/proto3/) : protobuf.dev, guide du langage de définition (IDL)
- [L'encodage binaire de Protobuf](https://protobuf.dev/programming-guides/encoding/) : protobuf.dev, pour comprendre le « `08 01` » de l'exposé
- [gRPC sur HTTP/2, la spécification](https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md) : en-têtes, trames DATA, trailers `grpc-status`
- [Le protocole gRPC-Web](https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-WEB.md) : ce qui change pour le navigateur
- [HTTP/2, RFC 9113](https://www.rfc-editor.org/rfc/rfc9113) : la norme du transport (2022, remplace la RFC 7540 de 2015)
- [Comparer les services gRPC avec les API HTTP](https://learn.microsoft.com/fr-fr/aspnet/core/grpc/comparison) **(FR)** : Microsoft Learn, gRPC face à REST
- [Annonce de gRPC par Google (2015)](https://developers.googleblog.com/en/introducing-grpc-a-new-open-source-http2-rpc-framework/) : l'historique
- [gRPC à la CNCF](https://www.cncf.io/projects/grpc/) : le projet open source et sa fondation

### Pratiquer : les outils de notre TP

- [Armeria, serveur gRPC](https://armeria.dev/docs/server-grpc) : le serveur de notre backend (gRPC, gRPC-Web, réflexion)
- [Connect-ES pour le web](https://connectrpc.com/docs/web/getting-started) : la bibliothèque de notre client Angular
- [Postman, client gRPC](https://learning.postman.com/docs/sending-requests/grpc/grpc-client-overview/) : appeler un service gRPC sans écrire de code
- [Codelab Google « Premiers pas avec gRPC-Java »](https://codelabs.developers.google.com/grpc/getting-started-grpc-java?hl=fr) **(FR)** : écrire son premier service pas à pas
- [Démarrage rapide Java](https://grpc.io/docs/languages/java/quickstart/) : grpc.io
- [Les codes de statut gRPC](https://grpc.io/docs/guides/status-codes/) : `NOT_FOUND (5)`, `INVALID_ARGUMENT (3)`…
- [Authentification et TLS](https://grpc.io/docs/guides/auth/) : grpc.io, pour la partie sécurité
- Kasun Indrasiri et Danesh Kuruppu, *gRPC: Up and Running*, O'Reilly, 2020 : le livre de référence

### Regarder : des vidéos sur YouTube

| Vidéo | Chaîne | Durée | Langue |
| --- | --- | --- | --- |
| [What is RPC? gRPC Introduction.](https://youtu.be/gnchfOojMk4) | ByteByteGo | 6 min | EN · **à voir en premier** |
| [What is gRPC? (Remote Procedure Calls)](https://youtu.be/hVrwuMnCtok) | IBM Technology | 7 min | EN |
| [gRPC Crash Course - Modes, Examples, Pros & Cons and more](https://youtu.be/Yw4rkaTc0f8) | Hussein Nasser | 1 h 20 | EN |
| [The complete gRPC course [Golang, Java, Protobuf]](https://www.youtube.com/playlist?list=PLy_6D98if3UJd5hxWNfAqKMr15HZqFnqf) | TECH SCHOOL | série | EN |
| [Communication inter-langages avec protobuf et gRPC](https://youtu.be/PQiPmZN_Xfs) | Human Talks | 9 min | **FR** |
| [#68 La spécification gRPC](https://youtu.be/HIP7oip8agc) | Dev Apps | 1 h 08 | **FR** |
