# 📊 Comptabilité Pro — Version Web Tunisie 2026

Application de comptabilité **100 % statique** (HTML / CSS / JavaScript), adaptée aux règles tunisiennes :
**Dinar Tunisien (DT)**, **TVA 19 % modifiable**, **Matricule Fiscal**, **RS sur TTC hors timbre**,
**CNSS / CSG / IRPP / charges patronales**, **TCL 0,2 %**, **IS 25 %**.

Aucun serveur, aucune base de données à installer : elle fonctionne directement sur **GitHub Pages**
(lien public gratuit à donner aux clients) et enregistre les données **dans le navigateur de chaque utilisateur**.

## 📁 Contenu du dossier

| Fichier | Rôle |
|---|---|
| `index.html` | Page d'accueil et menu latéral (21 écrans) |
| `styles.css` | Thème sombre identique à l'application bureau |
| `logic.js` | Logique comptable et fiscale (testable sous Node) |
| `app.js` | Interface : formulaires, tableaux, sauvegarde, exports |
| `Tutoriel Complet - Version Tunisie 2026 (SARL TechPro Services).docx` | Tutoriel pas à pas téléchargeable depuis l'appli |
| `tests/logic.test.js` | Tests automatisés (`node --test`) rejouant l'exercice 2026 |
| `.nojekyll` | Désactive Jekyll sur GitHub Pages |

## 🚀 Publier sur GitHub et obtenir le lien (5 minutes)

1. Créer un compte sur <https://github.com> si ce n'est pas déjà fait.
2. Cliquer **New repository** → nom : `comptabilite-web` → **Public** → **Create repository**.
3. Dans le dépôt : **Add file → Upload files** → glisser **TOUS les fichiers et le dossier `tests`** de ce répertoire
   (ou `git init && git add . && git commit -m "Version web Tunisie 2026" && git remote add origin <URL> && git push -u origin main`).
4. **Settings → Pages** → *Build and deployment* → **Source : Deploy from a branch** →
   **Branch : `main`** / **Folder : `/ (root)`** → **Save**.
5. Attendre 1 à 2 minutes : le lien apparaît en haut de la page,
   `https://<votre-pseudo>.github.io/comptabilite-web/` → le copier et le donner aux clients.

> 💡 À chaque modification, il suffit de re-uploader le fichier modifié : le lien reste le même.

## 🧑‍🎓 Utilisation par le client

1. Ouvrir le lien → **🏢 Société** : renseigner `SARL TechPro Services`, Matricule Fiscal, capital, exercice.
2. Suivre le **tutoriel .docx** (lien en bas de page ou bouton dans ⚙️ Paramètres) : c'est le client qui saisit toutes les données.
3. **⚙️ Paramètres → 💾 Sauvegarder la base (JSON)** à la fin de chaque séance :
   les données restent dans le navigateur de l'utilisateur, **pas sur GitHub** (chaque client a donc son propre espace privé).
   Pour transférer un travail d'un PC à un autre : **📥 Restaurer une sauvegarde**.
4. **📤 Exporter CSV** pour les écritures, factures de vente, clients ou mouvements bancaires.

## ✅ Corrections incluses (identiques à l'application bureau finale)

- « Matricule Fiscal » à la place de SIRET ; devise DT, TVA 19 % modifiable au double-clic / saisie libre.
- **RS tunisienne** = `(TTC − droits de timbre) × taux / 100` ; RS subie = **créance** (425600 au Débit, à imputer sur l'IS), RS retenue sur achat = dette.
- TVA déductible = factures d'achat **+ notes de frais remboursées** ; écritures `OD-TVA-période` soldant 445710 / 445660 / 445000.
- Anti-doublon sur les déclarations **TVA et TCL** (proposition de remplacement) ; TCL à **0,2 %** par défaut (au lieu de 0,1 %).
- Immobilisation : écriture OD **+ débit bancaire + mouvement** ; suppression qui annule tout proprement.
- Suppression de facture : nettoie écritures `VE`/`AC`, `BQ-REG` et mouvements bancaires.
- Bulletin de paie avec colonne **IRPP** et 5 écritures `PA` ; virement du salaire soldant 421000.
- Grand Livre avec capital automatique depuis la Société ; Bilan & Résultat avec équilibre Débit = Crédit.

## 🧪 Vérifier localement

```powershell
node --test tests/logic.test.js
python -m http.server 8000
# puis ouvrir http://127.0.0.1:8000/
```
