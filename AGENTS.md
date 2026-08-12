# PULSE — charte du projet

Point d'entrée de toute séance de travail. Ce fichier prime sur les
habitudes par défaut et sur les préconisations des skills.

## Sujet

PULSE est l'instrument de la **revue de clôture** d'un responsable
revenus d'un produit en abonnement B2B. Ce n'est pas un « dashboard
analytics » générique : c'est l'écran qu'on ouvre le lundi matin et le
premier du mois.

**Public.** Direction produit et direction revenus. Des gens qui
connaissent le vocabulaire du métier et qui n'ont pas besoin qu'on leur
explique ce qu'est un MRR — mais qui doivent pouvoir reproduire un
chiffre qu'on leur conteste en réunion.

**Rôle unique de la page d'accueil.** Dire en dix secondes si le mois
tient ses engagements, et où il décroche.

**Statut.** Démonstration technique. Les données sont **générées**, pas
réelles : le jeu est produit par un générateur déterministe dans
`src/data/dataset.js`. Ne jamais présenter un chiffre de PULSE comme un
résultat client.

## Décisions arrêtées

### Direction visuelle

| Axe | Décision |
|---|---|
| Champ clair | `#eef1f4` fond, `#ffffff` surface — papier de rapport, légèrement froid |
| Champ sombre | `#0b0e12` fond, `#131820` surface — ardoise bleutée, ni noir chaud ni noir pur |
| Marque | bordeaux `#7a2338` (clair) / `#c86885` (sombre) |
| Masse et lecture | **Public Sans**, dessinée pour la lecture de données publiques ; ses chiffres tabulaires portent toutes les mesures |
| Utilitaire | **Spline Sans Mono**, réservée à ce que la machine émet — horodatages, identifiants, graduations d'axe, raccourcis, codes. Jamais pour du texte lu |
| Rayons | deux valeurs : `6px` contrôles, `10px` surfaces. Pas de troisième |
| Élévation | par la surface et le trait avant l'ombre |

**Élément signature — la réconciliation du MRR.** La page d'accueil ne
s'ouvre pas sur quatre tuiles à courbe : elle s'ouvre sur un pont qui va
du MRR d'ouverture au MRR de clôture par les quatre mouvements du métier
(nouveau, expansion, contraction, résiliation). C'est l'artefact du
rapport de clôture. Il ne se déplace pas et ne se remplace pas.

### Couleur de données

`src/styles/tokens.css` porte trois systèmes séparés, qui ne se
mélangent jamais :

- **Catégoriel** (`--cat-1..5`) — identité. Ordre fixe, jamais cyclé.
  Une sixième série devient « Autres ».
- **Séquentiel** (`--seq-1..6`) — grandeur ordonnée : cohortes, offres,
  entonnoir. Une seule teinte, du clair au foncé.
- **Sémantique** (`--good`, `--warn`, `--bad`, `--info`) — états
  seulement. **Jamais recyclée en couleur de série**, et jamais égale à
  une valeur `--cat-*`.

> **Ne pas modifier une valeur `--cat-*` sans repasser le validateur.**
> `node scripts/validate_palette.js "<hex,…>" --mode light|dark`
> (skill `dataviz`). Les deux jeux actuels passent les six contrôles :
> bande de clarté, plancher de chroma, séparation daltonisme, plancher
> vision normale, contraste. Le vert forêt et le bleu ardoise de la
> version précédente échouaient — ils étaient indiscernables à ΔE 9,0
> en vision normale.

### Règles de visualisation

- **Jamais deux échelles verticales** sur un même cadre.
- La couleur suit l'entité, jamais son rang : un filtre qui change le
  nombre de séries ne doit pas repeindre les survivantes.
- Légende dès deux séries. L'identité ne repose jamais sur la seule
  couleur — il y a toujours un mot, une forme ou un signe en plus.
- Le texte porte des jetons de texte, jamais la couleur de la série.
- Grille et axes récessifs, marques fines, extrémités arrondies à 4 px
  ancrées à la ligne de base, écart de 2 px entre remplissages voisins.

### Honnêteté des chiffres

C'est la règle qui distingue ce projet d'une maquette.

1. **Une seule source.** Tout dérive de `dataset.js`. Si deux écrans
   affichent la même mesure, elle vient du même calcul. Un entonnoir
   dont la première marche contredit la tuile d'à côté est un bogue.
2. **La réconciliation doit tomber juste.** Ouverture + nouveau +
   expansion − contraction − résiliation = clôture. À l'euro près.
3. **NRR, GRR et taux de résiliation sont des taux mensuels**, calculés
   par blocs de trente jours puis moyennés géométriquement — voir
   `monthlyRates()`. Les calculer directement sur la fenêtre choisie
   donne des absurdités dès qu'elle dépasse le mois.
4. **La donnée n'est jamais fraîche ni complète, et on le dit.** Le
   bandeau de fraîcheur affiche l'heure de synchronisation ; la période
   en cours est marquée incomplète, et le dernier segment des courbes
   passe en pointillé.
5. **Chaque mesure porte sa définition** (le `?` de la tuile) et sa
   comparaison à la période précédente de même longueur.

### Plancher de qualité

Non négociable, et on ne s'en vante pas dans l'interface :

- Contraste ≥ 4,5:1 sur tout texte, dans les **deux** thèmes. Vérifié
  par composition réelle des fonds translucides, pas à l'œil.
- Focus clavier visible partout ; lien d'évitement en première
  tabulation ; piège de focus dans la palette et la fiche latérale.
- `prefers-reduced-motion` respecté : on garde l'opacité et la couleur,
  on retire les déplacements.
- Aucun débordement horizontal, de 375 px à 1560 px.
- Cibles tactiles ≥ 40 px sur téléphone.

### Motion

Tableau de bord : net et rapide. Courbes fortes, `--ease-out` par
défaut, sortie plus rapide que l'entrée.

- **La palette de commandes ne s'anime pas.** Elle s'ouvre au clavier
  des dizaines de fois par jour ; une transition la ferait paraître en
  retard sur la frappe.
- Transitions plutôt que keyframes sur tout ce qui peut être déclenché
  en rafale (notifications) : une keyframe interrompue repart de zéro.
- Rien au-dessus de 300 ms sur un élément d'interface.

## Stack

| Choix | Raison |
|---|---|
| Vite 6 | serveur de développement instantané, compilation sans configuration |
| Chart.js 4 | déjà en place, tuiles et infobulles solides. Cohortes, entonnoir et jauges sont en **HTML**, pas en canevas — ce sont des tableaux, ils doivent être lisibles au lecteur d'écran et sélectionnables |
| Aucun framework d'interface | les vues se reconstruisent entières ; à cette taille, un framework coûterait plus qu'il ne rapporte |

Le port du serveur vient de `process.env.PORT` — ne pas le recoder en
dur, plusieurs projets tournent en parallèle.

## Écrans

`revue` · `revenus` · `cohortes` · `entonnoir` · `comptes` ·
`acquisition`

**Toute entrée de navigation mène à un écran qui calcule réellement.**
Pas de lien mort, pas de contrôle décoratif : c'est ce qui trahit une
démonstration. Si une fonctionnalité ne peut pas être faite, elle sort
de la navigation.

## Langue

Interface, code, commentaires, commits et documentation en **français**.
Les noms de variables et de fonctions restent en anglais quand ils
portent un terme du métier déjà anglais (`mrr`, `churn`, `arpa`).

## Ce qui ne se déclenche jamais seul

Mise en ligne, `git push`, ouverture de PR, variables d'environnement,
suppression de données.
