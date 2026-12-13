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
- **Conduite libre** : voitures volables dans le trafic, physique arcade, frein à main, dégâts
- **5 missions** : livraison, course contre la montre, course-poursuite, taxi, contrebande sous pression policière
- **Police dynamique** : niveau de recherche (étoiles), poursuites, arrestations, sirènes
- **PNJ** : trafic avec évitement et piétons qui traversent la ville
- **Minimap rotative** + **carte interactive** (M) avec clic pour placer un GPS
- **Cycle jour/nuit** avec phares automatiques, sons (moteur, sirène) via Web Audio

## 🕹️ Commandes

| Touche | Action |
|---|---|
| ZQSD / WASD / Flèches | Se déplacer / conduire |
| Souris | Caméra |
| Maj | Sprint |
| Espace | Frein à main |
| E | Monter/sortir d'un véhicule, démarrer une mission |
| M | Carte interactive (clic = GPS) |
| Échap | Pause |

## 📁 Structure

```
index.html   → page du jeu + interface (HUD, cartes, écrans)
style.css    → style de l'interface
game.js      → moteur du jeu (Three.js via CDN, aucune dépendance à installer)
```

## 🛠️ Technologies

- [Three.js](https://threejs.org/) (r160, module ES via importmap CDN)
- Canvas 2D pour la minimap et la grande carte
- Web Audio API pour le moteur et la sirène

Amuse-toi bien, et méfie-toi des étoiles bleues ! 🚓
