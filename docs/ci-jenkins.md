# CI Jenkins

Jenkins tourne en local dans Docker, sans coût AWS. Fichiers : `Jenkinsfile`, `ci/Dockerfile.jenkins` et `ci/docker-compose.jenkins.yml`.

## Étapes du pipeline

| Étape | Action | Si elle échoue |
|---|---|---|
| Checkout & Version | Récupère le code et calcule le tag `<numéro de build>-<commit>` | Arrêt |
| Build | Construit les 4 images en parallèle, depuis la racine du dépôt | Arrêt |
| Scan Trivy | Cherche les vulnérabilités `CRITICAL` | Arrêt, aucune image publiée |
| Push ECR | Publie les images avec leur tag et `latest` (4 essais en cas de coupure réseau) | Arrêt |

Le paramètre `PUSH_TO_ECR` permet de désactiver la publication pour tester seulement le build et le scan.

## Lancement

```bash
docker compose -f ci/docker-compose.jenkins.yml up --build -d
```

Interface : <http://localhost:8081>. Créer ensuite un job Pipeline relié au dépôt.

## Accès AWS

À enregistrer dans *Administrer Jenkins > Credentials*, en type *Secret text*. Aucune clé ne doit figurer dans le `Jenkinsfile` ni dans Git.

| Identifiant Jenkins | Contenu |
|---|---|
| `aws-access-key-id` | `AWS_ACCESS_KEY_ID` |
| `aws-secret-access-key` | `AWS_SECRET_ACCESS_KEY` |
| `aws-session-token` | `AWS_SESSION_TOKEN` |
| `aws-account-id` | ID du compte AWS |

Les clés AWS Academy sont temporaires : mettre à jour les trois premières à chaque nouvelle session du lab.

## Après un build réussi

Reporter le tag publié dans `helm/streaming-app/values.yaml` (actuellement `6-b7eb985`), puis fusionner dans `main` : ArgoCD déploie la nouvelle version.
