# GTA VII — PARIS 🗼🚗

Un jeu vidéo open-world 3D **jouable dans le navigateur**, inspiré de la série GTA, qui se déroule dans une **Paris** reconstruite en 3D : la Seine, la Tour Eiffel, l'Arc de Triomphe, Notre-Dame, le Louvre, le Sacré-Cœur, le Moulin Rouge et la tour Montparnasse.

> Projet hommage amateur, sans aucun lien avec Rockstar Games.

## 🎮 Lancer le jeu

Aucune installation : ouvre simplement `index.html` dans un navigateur récent (Chrome, Edge, Firefox), ou serve le dossier :

```bash
npx serve .
# ou
python3 -m http.server 8000
```

💡 **Astuce GitHub Pages** : active Pages sur la branche principale (Settings → Pages) pour jouer directement depuis le navigateur en ligne.

## ✨ Contenu

- **Ville ouverte 3D de 760 × 760 m** : grille haussmannienne, trottoirs, parcs, la Seine avec ses ponts
- **Conduite libre** : voitures volables dans le trafic, physique arcade, frein à main, dégâts, explosions, collisions entre voitures
- **Véhicules 3D réels (GLB)** : **Sportive GT** et **Camionnette** achetables à la concession, et 3 exemplaires garés dans la ville — vrais modèles 3D open source avec textures intégrées
- **6 missions jouables** : livraison, course de checkpoints chrono, destruction d'une voiture cible, convoyage au Louvre, casse chronométré et **braquage de la Banque de France** (coffre + 60 s de survie police) — avec **GPS automatique** et distance affichée en temps réel
- **Police dynamique** : niveau de recherche (étoiles), poursuites, tirs de riposte, arrestations, sirènes
- **8 armes** : poings, couteau, batte (corps à corps), pistolet, fusil à pompe (6 plombs), mitraillette (auto), sniper et **grenades** (physique : rebonds, explosion avec dégâts de zone) — touches 1-8
- **5 bâtiments visitables** (portes encadrées lumineuses) : **Armurerie**, **Concession**, **Appartement**, **Hôpital** (soin 200 €) et **Banque** avec intérieurs meublés, éclairage intérieur correct et sol en marbre damier
- **Système d'argent** : récompenses de missions, achats d'armes/munitions, voitures (sportive 5 000 €, 4x4 3 500 €), amendes et frais d'hôpital
- **Sauvegarde automatique** : argent, armes, munitions et missions sauvegardés (option « Dormir » dans l'appartement)
- **Argent des PNJ** : chaque passant possède du **liquide et un compte en banque** — braque-le avec **G** (arme à balles obligatoire) pour tout lui prendre, ou élimine-le et **ramasse le butin** qui tombe (pile verte sur la minimap)
- **PNJ réactifs** : trafic et piétons qui **fuient paniqués** après les coups de feu, collisions voiture-voiture avec dégâts, immeubles parisiens à 4 styles de façades (balcons haussmanniens, briques, verre émissif la nuit), toits mansardés, cheminées et auvents colorés, jour/nuit avec phares automatiques et ombres dynamiques
- **Textures photoréalistes générées par IA** : façades haussmanniennes, asphalte, pavés parisiens, zinc des toits et eau de la Seine
- **Manette PS4/Xbox** : sticks, gâchettes, changements d'arme — branche et joue
- **Réglages des touches** : Échap → Réglages, clique sur une action puis appuie sur la touche voulue (sauvegardé)
- **Vraie sortie** : bouton « Quitter le jeu » dans la pause
- **Minimap rotative** + **carte interactive** (M) avec clic pour placer un GPS
- **Sons** (moteur, sirène, tirs, explosions) via Web Audio

## 🕹️ Commandes

| Touche | Action |
|---|---|
| ZQSD / WASD / Flèches | Se déplacer / conduire |
| Souris | Caméra |
| Clic gauche | Tirer (arme équipée) |
| 1 – 8 | Changer d'arme — ou acheter en boutique |
| Maj | Sprint |
| Espace | Frein à main |
| E | Monter/sortir d'un véhicule, portes, coffre de la banque, démarrer une mission |
| G | Braquer un passant (arme à balles) — prend son liquide ET son compte en banque |
| M | Carte interactive (clic = GPS) |
| Échap | Pause |

## 📁 Structure

```
index.html   → page du jeu + interface (HUD, cartes, écrans)
style.css    → style de l'interface
game.js      → moteur du jeu (Three.js r160 embarqué dans lib/, aucune dépendance à installer)
lib/         → Three.js + textures libres (briques, gazon, marbre)
```

## 🛠️ Technologies

- [Three.js](https://threejs.org/) (r160, module ES via importmap CDN)
- Canvas 2D pour la minimap et la grande carte
- Web Audio API pour le moteur et la sirène

Amuse-toi bien, et méfie-toi des étoiles bleues ! 🚓
