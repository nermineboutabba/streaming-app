# Architecture

## Vue AWS

```mermaid
flowchart TB
    U([Utilisateur]) --> LB[Load Balancer AWS]
    subgraph AWS["AWS us-east-1 (Academy Learner Lab)"]
        ECR[(4 dépôts ECR)]
        subgraph VPC
            LB
            NAT[NAT Gateway]
            subgraph EKS["Cluster EKS 1.32 : 2 nœuds t3.medium, sous-réseaux privés"]
                subgraph NS1["namespace streaming-app"]
                    GW[gateway<br/>1 à 3 pods]
                    US[user-service]
                    VS[video-service]
                    IS[interaction-service]
                    K[Kafka KRaft]
                    HPA{{HPA}} -.-> GW
                end
                subgraph NS2["namespace monitoring"]
                    P[Prometheus] --> G[Grafana]
                end
                subgraph NS3["namespace argocd"]
                    A[ArgoCD]
                end
            end
            EBS[(Volumes EBS)]
        end
    end
    LB --> GW
    GW -- gRPC --> US & VS & IS
    IS -- événements --> K --> VS
    US -- événements --> K
    US & VS & IS --- EBS
    P -. "/metrics" .-> GW & US & VS & IS
    ECR -. images .-> EKS
```

## Chaîne CI/CD

```mermaid
flowchart LR
    D([Développeuse]) -->|Pull Request| GH[GitHub main]
    GH --> J[Jenkins local]
    J --> B[Build des 4 images] --> T{Trivy}
    T -->|CVE critique| X[Échec]
    T -->|OK| E[(Amazon ECR)]
    GH -->|chart Helm| A[ArgoCD] --> K[Cluster EKS]
    E -->|images| K
```

Le tag de la nouvelle image doit être reporté dans `helm/streaming-app/values.yaml` pour qu'ArgoCD la déploie.

## Parcours d'un like

```mermaid
sequenceDiagram
    Client->>gateway: POST /api/like
    gateway->>interaction-service: LikeVideo (gRPC)
    interaction-service->>interaction-service: Enregistre le like (SQLite)
    interaction-service->>gateway: totalLikes
    gateway->>Client: 200
    interaction-service->>Kafka: VIDEO_LIKED (topic video-events)
    Kafka->>video-service: VIDEO_LIKED
    video-service->>video-service: likes = likes + 1
```

## Choix techniques

| Choix | Raison |
|---|---|
| Un seul réplica pour les services avec données | SQLite et les volumes EBS ne se partagent pas entre plusieurs pods |
| HPA sur le gateway uniquement | Il ne stocke rien : on peut le multiplier sans risque |
| Kafka dans le cluster | Évite le coût d'Amazon MSK |
| Rôle IAM `LabRole` existant | AWS Academy interdit de créer des rôles IAM ou un fournisseur OIDC ; `LabRole` sert au cluster et aux nœuds |
| Jenkins en local | Aucun coût AWS pour la CI |
| Grafana sans Load Balancer | Un `port-forward` suffit, et l'interface n'est pas exposée sur Internet |
