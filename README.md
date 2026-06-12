# 📚 Simulateur d'Examen — Histoire du Québec et du Canada (085-404)

Application web interactive pour préparer l'épreuve ministérielle d'Histoire du Québec et du Canada de 4e secondaire.

## 🚀 Déploiement sur GitHub Pages (2 minutes)

### Prérequis
- Un compte GitHub gratuit
- Git installé sur votre ordinateur

### Étapes

1. **Créez un nouveau dépôt sur GitHub**
   - Allez sur [github.com/new](https://github.com/new)
   - Nommez-le `histoire-qc-404` (ou ce que vous voulez)
   - Laissez-le **Public**
   - Ne cochez PAS « Add a README file »
   - Cliquez **Create repository**

2. **Poussez le code depuis votre terminal**
   ```bash
   cd histoire-qc-404
   git init
   git add .
   git commit -m "Initial commit - Simulateur d'examen 085-404"
   git branch -M main
   git remote add origin https://github.com/VOTRE_NOM/histoire-qc-404.git
   git push -u origin main
   ```

3. **Activez GitHub Pages**
   - Dans votre dépôt GitHub, allez dans **Settings** → **Pages**
   - Sous « Source », sélectionnez **Deploy from a branch**
   - Branch : `main`, dossier : `/ (root)`
   - Cliquez **Save**

4. **Partagez le lien !**
   - Après 1-2 minutes, votre site sera disponible à :
   - `https://VOTRE_NOM.github.io/histoire-qc-404/`

## 🏗️ Structure du projet

```
histoire-qc-404/
├── index.html          # Page principale
├── css/
│   └── style.css       # Design system & styles
├── js/
│   └── app.js          # Logique de l'application
├── data/
│   └── questions.json  # Banque de questions (23 questions)
└── README.md           # Ce fichier
```

## ✨ Fonctionnalités

- **23 questions** couvrant les 4 périodes du programme
- **6 types de questions** : chronologie, réponse courte, développement, association, avant/après, schéma
- **Section B** : Schéma conceptuel interactif (diagramme arborescent)
- **Section C** : Développement avec schéma de planification et rédaction
- **Chronomètre** de 3 heures
- **Correction automatique** pour les questions objectives
- **Auto-évaluation** guidée pour les questions à développement
- **Score final** sur 60 points avec détail par section
- **Zéro login** : fonctionne immédiatement

## 📖 Licence

Ce projet est destiné à un usage éducatif personnel.
