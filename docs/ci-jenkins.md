# CI Jenkins

Jenkins tourne en local dans Docker, sans coût AWS. Fichiers : `Jenkinsfile`, `ci/Dockerfile.jenkins` et `ci/docker-compose.jenkins.yml`.

## Étapes du pipeline

| Étape | Action | Si elle échoue |
|---|---|---|
| Checkout | Récupère le code sur GitHub | Arrêt |
| Build | Construit les 4 images depuis la racine du dépôt | Arrêt |
| Scan Trivy | Cherche les vulnérabilités `CRITICAL` | Arrêt, aucune image publiée |
| Push ECR | Publie les images avec le tag `<numéro de build>-<commit>` | Arrêt |

## Lancement

```bash
docker compose -f ci/docker-compose.jenkins.yml up --build -d
```

Dans Jenkins, enregistrer les accès AWS dans *Administrer Jenkins > Credentials* (clés de l'utilisateur IAM de la CI, région, ID de compte), puis créer un job Pipeline relié au dépôt. Aucune clé ne doit figurer dans le `Jenkinsfile` ni dans Git.

## Après un build réussi

Reporter le tag publié dans `helm/streaming-app/values.yaml`, puis fusionner dans `main` : ArgoCD déploie la nouvelle version.
