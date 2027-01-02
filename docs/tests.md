# Tests

Les scripts demandent seulement Node.js 22. Ils passent uniquement par le gateway, comme un vrai client.

## 1. Parcours complet

```bash
# En local
node tests/e2e-test.mjs

# Sur AWS
LB=$(kubectl get svc gateway -n streaming-app -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')
node tests/e2e-test.mjs "http://$LB" "http://$LB:4000"
```

Le script enchaîne inscription, connexion JWT, upload, lecture du fichier, liste, recherche, commentaire, GraphQL et like, puis attend que Kafka mette à jour le compteur. Il crée à chaque fois un utilisateur et une vidéo de test.

## 2. Test de charge du HPA

Terminal 1 :

```bash
kubectl get hpa -n streaming-app -w
```

Terminal 2 (180 secondes, 20 connexions) :

```bash
node tests/load-test.mjs "http://$LB" 180 20
```

Résultat attendu : le CPU dépasse 60 %, puis le gateway passe de 1 à 2 ou 3 réplicas. La baisse commence environ 5 minutes après la fin de la charge. Si les réplicas ne bougent pas, augmenter le nombre de connexions (100 au maximum).

## 3. Résultats en local (24/12/2026)

Environnement : les 4 images du projet et Kafka dans Docker, sans Kubernetes.

| Vérification | Résultat |
|---|---|
| Parcours complet | 13 étapes réussies sur 13 |
| Charge de 45 s, 10 connexions | 12 022 requêtes réussies, 0 erreur, 267 requêtes/s, p95 de 62 ms |
| Cibles Prometheus | 4 services UP |
| Requêtes du dashboard | Toutes acceptées par Prometheus |
| Dashboard Grafana | Trafic et Node.js affichés correctement ; nœuds et HPA vides, car ils demandent Kubernetes |
| Alertes (`promtool test rules`) | Les 2 se déclenchent sur une panne simulée, et restent inactives sinon |
| ServiceMonitors et alertes | Acceptés par un cluster Kubernetes local |

![Dashboard Grafana pendant un test local](captures/dashboard-local.png)

## 4. Résultats sur EKS

Tests du 02/01/2027 sur le cluster `streaming-app-eks` (`us-east-1`), images `6-b7eb985`.

| Vérification | Résultat | Capture |
|---|---|---|
| Parcours complet sur le Load Balancer | 13 étapes réussies sur 13 | `app-e2e.png` |
| 4 microservices UP dans Prometheus | Réussi | `prometheus-targets.png` |
| Dashboard, nœuds et HPA compris | Tous les panneaux affichent des données | `grafana-*.png` |
| Charge 1 : 180 s, 20 connexions | 49 902 requêtes réussies, 0 erreur, 277 requêtes/s, p95 de 175 ms | `grafana-services.png` |
| Charge 2 : mêmes réglages | 46 239 requêtes réussies, 0 erreur, 257 requêtes/s, p95 de 193 ms | `grafana-services.png` |
| Montée du HPA | De 1 à 3 pods pendant la charge 2 (CPU jusqu'à 293 % de la demande), retour à 1 pod environ 5 minutes après la charge 1 | `grafana-hpa.png`, `hpa-watch.png` |
| Alerte `ServiceIndisponible` | Déclenchée pendant une vraie panne de 3 services | `prometheus-alertes.png` |
| Suppression vérifiée | À faire | `aws-vide.png` |

### Problèmes rencontrés

- **Charge lancée depuis un PC :** un premier essai a saturé la connexion internet locale et a été interrompu. Les charges 1 et 2 ont tourné dans un pod du cluster, avec le même script et l'URL du Load Balancer.
- **HPA annulé par ArgoCD :** le chart fixe `replicas: 1`, et ArgoCD a ramené le gateway de 2 à 1 pod pendant cet essai interrompu. Les charges 1 et 2 ont été lancées après avoir réglé ArgoCD pour ignorer ce champ (voir [déploiement](deploiement-aws.md)).

## Problème connu

`GET /api/users/:id` et `PUT /api/users/:id` renvoient « User not found », même pour un utilisateur existant. Le gateway envoie `user_id`, alors que son chargement des fichiers proto attend `userId`. Ces routes ne font pas partie du parcours testé.
