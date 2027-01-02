# Captures d'écran du rapport

Toutes les captures, sauf la dernière, se prennent **avant** la suppression. Masquer l'ID de compte AWS, les adresses e-mail, les jetons et les mots de passe.

`dashboard-local.png` vient d'un test local avec Docker : elle ne remplace pas les captures sur EKS.

| Fait | Fichier | Contenu |
|---|---|---|
| [ ] | `aws-eks.png` | Cluster EKS et nœuds `Ready` |
| [ ] | `aws-ecr.png` | 4 dépôts ECR avec le tag `6-b7eb985` |
| [ ] | `aws-load-balancer.png` | Load Balancer actif |
| [ ] | `aws-budget.png` | Alerte AWS Budgets, ou crédit du Learner Lab si le lab bloque ce service |
| [ ] | `jenkins-pipeline.png` | Build, Trivy et push ECR en vert |
| [ ] | `jenkins-trivy.png` | Journal Trivy sans vulnérabilité CRITICAL |
| [ ] | `argocd.png` | `streaming-app` en Healthy et Synced |
| [ ] | `kubectl-ressources.png` | `kubectl get pods,svc,pvc,hpa -n streaming-app` |
| [ ] | `app-e2e.png` | `e2e-test.mjs` sur l'URL du Load Balancer |
| [ ] | `app-rest-graphql.png` | Requêtes REST et GraphQL |
| [ ] | `prometheus-targets.png` | 4 microservices UP |
| [ ] | `prometheus-alertes.png` | Les 2 alertes |
| [ ] | `grafana-services.png` | Dashboard : trafic et Node.js |
| [ ] | `grafana-cluster.png` | Dashboard : nœuds du cluster |
| [ ] | `grafana-hpa.png` | Montée de 1 à 2 ou 3 réplicas |
| [ ] | `hpa-watch.png` | `kubectl get hpa -w` pendant la charge |
| [ ] | `aws-vide.png` | Console sans ressource, après suppression |
