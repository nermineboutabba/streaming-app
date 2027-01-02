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
| [x] | `kubectl-ressources.png` | `kubectl get pods,svc,pvc,hpa -n streaming-app` |
| [x] | `app-e2e.png` | `e2e-test.mjs` sur l'URL du Load Balancer |
| [x] | `app-rest-graphql.png` | Requêtes REST et GraphQL |
| [x] | `prometheus-targets.png` | 4 microservices UP |
| [x] | `prometheus-alertes.png` | Les 2 alertes |
| [x] | `grafana-services.png` | Dashboard : trafic et Node.js |
| [x] | `grafana-cluster.png` | Dashboard : nœuds du cluster |
| [x] | `grafana-hpa.png` | Montée de 1 à 2 ou 3 réplicas |
| [x] | `hpa-watch.png` | `kubectl get hpa -w` pendant la charge |
| [ ] | `aws-vide.png` | Console sans ressource, après suppression |
