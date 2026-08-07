# PULSE — Dashboard d'analytics produit

Tableau de bord d'analyse produit : cinq vues de pilotage ramenées à un seul
écran, un filtre temporel unique pour toutes les cartes, et des chiffres
tabulaires qui ne font jamais bouger la mise en page.

**[Voir le site →](https://pulse-rho-two-53.vercel.app/)**

## Le parti pris

Un tableau de bord échoue de deux façons : il éparpille l'information sur six
onglets, ou il tremble à chaque rafraîchissement. Les deux se corrigent par la
mise en page.

- **Cinq vues, un écran.** Acquisition, activation, rétention, revenu et
  cohortes tiennent ensemble. On compare sans naviguer.
- **Un seul filtre temporel** — 7, 30 ou 90 jours — qui pilote toutes les
  cartes à la fois. Deux filtres indépendants produisent toujours, tôt ou tard,
  une lecture fausse.
- **Chiffres tabulaires partout.** Une valeur qui passe de 9 à 10 ne décale
  plus rien : chaque glyphe occupe la même chasse. C'est un détail de fonte qui
  décide de la stabilité de l'écran.

## Stack

Next.js · TypeScript · Tailwind CSS · Recharts · Vercel

## Statut

Projet de démonstration : les données affichées sont générées, aucune source
réelle n'est connectée. Il sert à montrer une approche de la donnée dense.

## Étude de cas

Les décisions de conception sont détaillées ici :
**[michaelkodji.com/fr/projects/pulse-analytics](https://michaelkodji.com/fr/projects/pulse-analytics)**

---

Michael Kodji — développeur web full stack, Abidjan · [michaelkodji.com](https://michaelkodji.com)
