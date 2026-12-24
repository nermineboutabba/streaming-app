# Streaming App : mini-projet DevOps

Plateforme de vidéos composée de 4 microservices Node.js, conteneurisée avec Docker et déployée sur Amazon EKS.

**Équipe :** Nermine, Chourouk et Farah | DevOps 2026-27 (Dr. Salah Gontara)

## Les services

| Service | Rôle | Ports | Stockage |
|---|---|---|---|
| `gateway` | Point d'entrée REST et GraphQL | 3001 (REST), 4000 (GraphQL) | Aucun |
| `user-service` | Comptes, connexion JWT, abonnements | 50051 (gRPC), 3000 (métriques) | Fichier JSON |
| `video-service` | Upload, liste et recherche de vidéos | 3002 (HTTP), 50052 (gRPC) | SQLite et fichiers |
| `interaction-service` | Commentaires et likes | 50053 (gRPC), 3003 (métriques) | SQLite |
| Kafka (KRaft) | Transport des événements entre services | 9092 | - |

Le gateway appelle les services en gRPC. Un like est d'abord enregistré par `interaction-service`, puis transmis par Kafka à `video-service`, qui met à jour le compteur de la vidéo.

## Démarrage rapide

```bash
docker compose up --build -d
node tests/e2e-test.mjs
```

## Documentation

| Document | Contenu |
|---|---|
| [Architecture](docs/architecture.md) | Schémas AWS, applicatif et CI/CD |
| [Installation locale](docs/installation-locale.md) | Prérequis et lancement avec Docker Compose |
| [CI Jenkins](docs/ci-jenkins.md) | Build, scan Trivy et push ECR |
| [Déploiement AWS](docs/deploiement-aws.md) | Terraform, EKS, Helm et ArgoCD |
| [Monitoring](docs/monitoring.md) | Prometheus, Grafana et alertes |
| [Tests](docs/tests.md) | Parcours complet, charge HPA et résultats |
| [Suppression](docs/suppression.md) | Suppression complète des ressources AWS |
| [Captures](docs/captures/README.md) | Liste des captures d'écran du rapport |

## Organisation du dépôt

```
gateway/  user-service/  video-service/  interaction-service/   microservices
proto/        contrats gRPC partagés
terraform/    infrastructure AWS
helm/         chart Kubernetes de l'application
argocd/       déploiement GitOps
ci/           Jenkins local
monitoring/   Prometheus, Grafana, alertes et dashboard
tests/        tests de bout en bout et de charge
docs/         documentation
```
