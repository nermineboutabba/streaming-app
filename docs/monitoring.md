# Monitoring : Prometheus et Grafana

## Principe

1. Chaque microservice publie ses mesures sur `/metrics`.
2. Un `ServiceMonitor` indique à Prometheus quel service lire. Prometheus passe toutes les 15 secondes et enregistre les valeurs.
3. Grafana interroge Prometheus et dessine les graphiques.

| Service | Port lu | Mesures spécifiques |
|---|---|---|
| `gateway` | `http` (3001) | Requêtes HTTP et latence |
| `video-service` | `http` (3002) | Requêtes HTTP et latence |
| `user-service` | `metrics` (3000) | Nombre d'appels gRPC |
| `interaction-service` | `metrics` (3003) | Nombre d'appels gRPC |

Tous publient aussi la mémoire, le CPU et l'event loop de Node.js. Node Exporter ajoute les nœuds, et kube-state-metrics l'état des pods et du HPA.

## Fichiers

| Fichier | Rôle |
|---|---|
| `monitoring/values-prometheus.yaml` | Réglages du chart Helm |
| `monitoring/servicemonitors.yaml` | Les 4 services à surveiller |
| `monitoring/alerts.yaml` | Les 2 alertes |
| `monitoring/dashboards/streaming-app.json` | Le dashboard Grafana |
| `monitoring/kustomization.yaml` | Applique les 3 fichiers précédents ensemble |

## Installation

L'application doit déjà être déployée dans le namespace `streaming-app`.

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
kubectl create namespace monitoring

# Mot de passe Grafana, hors de Git
kubectl create secret generic grafana-admin -n monitoring \
  --from-literal=admin-user=admin \
  --from-literal=admin-password='<mot-de-passe-au-choix>'

helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
  --version 96.9.5 -n monitoring -f monitoring/values-prometheus.yaml --wait

# Après Helm : ce chart installe les types ServiceMonitor et PrometheusRule
kubectl apply -k monitoring/
kubectl get pods -n monitoring
```

## Accès

Chaque commande occupe un terminal.

```bash
kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090
kubectl port-forward -n monitoring svc/monitoring-grafana 3100:80
```

- Prometheus : <http://localhost:9090/targets> et <http://localhost:9090/alerts>
- Grafana : <http://localhost:3100>, dashboard **Streaming App - Vue globale**

## Alertes

| Alerte | Condition | Gravité |
|---|---|---|
| `ServiceIndisponible` | Un service ou Kafka n'a aucun pod disponible pendant 1 minute | critical |
| `TauxErreurs5xxEleve` | Plus de 5 % d'erreurs 5xx sur le gateway pendant 2 minutes | warning |

Elles sont visibles dans Prometheus et Grafana. Alertmanager est désactivé pour économiser des ressources : aucun e-mail n'est envoyé.

## Limites

- Les métriques sont stockées dans le pod : elles sont perdues s'il est supprimé. C'est voulu, car le cluster est détruit après chaque session.
- `user-service` et `interaction-service` comptent leurs appels, mais ne mesurent pas leur durée.
- Le port GraphQL (4000) n'est pas compté dans les métriques HTTP du gateway.

## Problèmes fréquents

| Symptôme | Vérification |
|---|---|
| Une cible est absente | `kubectl get svc -n streaming-app --show-labels` : le label `app` et le nom du port doivent correspondre au ServiceMonitor |
| Une cible est DOWN | `kubectl logs -n streaming-app deploy/<service>` |
| Panneaux HPA vides | `kubectl get hpa -n streaming-app` : si la cible est `<unknown>`, Metrics Server est absent |
| Pod en `Pending` | `kubectl describe pod <pod> -n monitoring` : souvent un manque de place sur les nœuds |
