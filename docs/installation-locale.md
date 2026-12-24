# Installation locale

## Prérequis

| Outil | Utilité |
|---|---|
| Git | Récupérer le projet |
| Docker Desktop | Lancer les conteneurs |
| Node.js 22 | Lancer les scripts de test |

## Lancer l'application

```bash
git clone https://github.com/nermineboutabba/streaming-app.git
cd streaming-app
docker compose up --build -d
docker compose ps
```

Attendre que les 4 services soient `healthy`. Les ports 3000 à 3003, 4000, 9092 et 50051 à 50053 doivent être libres.

`JWT_SECRET` a une valeur de développement par défaut. Pour la changer, créer un fichier `.env` (ignoré par Git) :

```
JWT_SECRET=<votre-valeur>
```

## Vérifier

```bash
curl http://localhost:3001/health
curl http://localhost:3001/metrics
node tests/e2e-test.mjs
```

## Arrêter

```bash
docker compose down       # garde les données
docker compose down -v    # supprime aussi les données
```

## Problèmes fréquents

| Message | Solution |
|---|---|
| `port is already allocated` | Un autre programme utilise le port : `docker ps`, puis arrêter le conteneur concerné |
| `Cannot connect to the Docker daemon` | Démarrer Docker Desktop |
| Un service reste `unhealthy` | Lire ses journaux : `docker compose logs <service>` |
