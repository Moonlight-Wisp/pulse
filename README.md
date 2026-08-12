# PULSE — revue de clôture

Tableau de bord d'un produit en abonnement. Ce n'est pas un « dashboard
analytics » générique : c'est l'écran qu'on ouvre le lundi matin et le premier
du mois, pour répondre à une seule question — le mois tient-il ses engagements,
et où décroche-t-il ?

**[Voir le site →](https://pulse-rho-two-53.vercel.app/)**

## Le parti pris

**La page s'ouvre sur un artefact comptable, pas sur des mesures.** La
réconciliation du revenu récurrent va du MRR d'ouverture au MRR de clôture par
les quatre mouvements du métier — nouveau, expansion, contraction, résiliation.
C'est le document que produit une clôture. Quatre tuiles à courbe, c'est la
réponse que tout le monde donne.

**Les mots du métier servent de libellés.** NRR, rétention brute, quick ratio,
ARPA, cohorte, activation. Un écran qui parle la langue de ceux qui l'utilisent
n'est transposable à aucun concurrent.

**Une seule source de chiffres.** Tout dérive d'un même générateur. Si deux
écrans affichent la même mesure, elle vient du même calcul : la somme des offres
retombe à l'euro près sur le MRR de clôture, et le nombre de comptes est
identique partout où il apparaît. Un tableau de bord dont les parties ne font
pas le total se démonte en dix secondes.

**La donnée n'est jamais fraîche ni complète, et on le dit.** Heure de
synchronisation affichée, période en cours marquée incomplète, dernier segment
des courbes en pointillé. Taire un creux d'affichage le ferait passer pour un
décrochage réel.

**Les taux sont calculés juste.** NRR, rétention brute et résiliation sont des
taux mensuels : ils sont calculés par blocs de trente jours puis moyennés
géométriquement. Les rapporter au MRR d'ouverture sur une fenêtre d'un an — ce
que fait le calcul naïf — donne une résiliation de 205 %.

## Les écrans

`Revue` · `Revenus` · `Cohortes` · `Entonnoir` · `Comptes` · `Acquisition`

Chaque entrée de navigation mène à un écran qui calcule réellement. Pas de lien
mort ni de contrôle décoratif : la recherche filtre, le tri trie, l'export
télécharge un fichier.

La période choisie vit dans l'adresse — `#/revenus?periode=7` rouvre exactement
le même écran chez la personne à qui on l'envoie.

## Couleur et accessibilité

Trois systèmes de couleur séparés qui ne se mélangent jamais : catégoriel pour
l'identité, séquentiel pour les grandeurs ordonnées, sémantique pour les états.
Les jeux catégoriels sont validés par script — bande de clarté, plancher de
chroma, séparation en vision daltonienne et en vision normale, contraste — en
thème clair comme en thème sombre.

Contraste supérieur à 4,5:1 sur tout texte dans les deux thèmes, mesuré par
composition réelle des fonds translucides. Navigation clavier complète, focus
visible, mouvement réduit respecté, aucun débordement horizontal de 375 px à
1560 px.

## Stack

Vite · JavaScript · CSS natif · Chart.js · Vercel

Pas de framework d'interface : les vues se reconstruisent entières, et à cette
taille un framework coûterait plus qu'il ne rapporterait. Les cohortes,
l'entonnoir et les jauges sont en HTML plutôt qu'en canevas — ce sont des
tableaux, ils doivent rester lisibles au lecteur d'écran et sélectionnables.

## Statut

Projet de démonstration : **les données affichées sont générées**, aucune source
réelle n'est connectée. Le générateur est déterministe — deux chargements
donnent exactement les mêmes chiffres. Aucun chiffre de PULSE ne doit être
présenté comme un résultat client.

Les conventions du projet sont dans [`AGENTS.md`](AGENTS.md).

## Étude de cas

Les décisions de conception sont détaillées ici :
**[michaelkodji.com/fr/projects/pulse-analytics](https://michaelkodji.com/fr/projects/pulse-analytics)**

---

Michael Kodji — développeur web full stack, Abidjan · [michaelkodji.com](https://michaelkodji.com)
