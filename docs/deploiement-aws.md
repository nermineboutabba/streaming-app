# Déploiement sur AWS

Environnement : AWS Academy Learner Lab, région `us-east-1`, EKS 1.32.

> **Coût :** le cluster est facturé dès sa création, environ 5 à 6 $ par jour. Suivre la [procédure de suppression](suppression.md) avant de fermer le lab : la fin de la session ne supprime pas l'infrastructure.

## Prérequis

AWS CLI v2, Terraform 1.5 ou plus, `kubectl`, Helm 3 ou plus, Node.js 22 et une session Learner Lab démarrée.

## 1. Accès AWS

Dans le Learner Lab, ouvrir *AWS Details > AWS CLI > Show* et copier le bloc dans `~/.aws/credentials` :

```ini
[default]
aws_access_key_id=<clé>
aws_secret_access_key=<secret>
aws_session_token=<jeton>
```

Ces clés expirent avec la session (4 heures) : il faut les recopier à chaque fois. Elles ne doivent jamais aller dans Git.

```bash
export AWS_DEFAULT_REGION=us-east-1
aws sts get-caller-identity
```

Le compte affiché doit être celui de `global.awsAccountId` dans `helm/streaming-app/values.yaml`.

## 2. Infrastructure (Terraform)

AWS Academy interdit de créer des rôles IAM : Terraform réutilise le rôle existant `LabRole`.

```bash
cd terraform
terraform init
terraform apply -target=aws_ecr_repository.microservices   # dépôts ECR seuls, avant le premier push Jenkins
terraform plan
terraform apply                                            # VPC, EKS, nœuds et add-ons
cd ..
aws eks update-kubeconfig --region us-east-1 --name streaming-app-eks
kubectl get nodes
```

L'état Terraform est local : **garder le fichier `terraform.tfstate`**, sans lequel `terraform destroy` ne peut rien supprimer.

## 3. Metrics Server

Le HPA en a besoin, et Terraform ne l'installe pas.

```bash
kubectl get deployment metrics-server -n kube-system
```

S'il est absent :

```bash
aws eks create-addon --region us-east-1 --cluster-name streaming-app-eks --addon-name metrics-server
kubectl top nodes
```

## 4. Secret de l'application

Le nom `streaming-secrets` est celui attendu par le chart Helm.

```bash
kubectl create namespace streaming-app
kubectl create secret generic streaming-secrets -n streaming-app \
  --from-literal=JWT_SECRET="$(openssl rand -hex 32)"
```

## 5. ArgoCD et application

Vérifier d'abord dans `helm/streaming-app/values.yaml` l'ID de compte AWS et les tags publiés par Jenkins.

```bash
kubectl create namespace argocd
kubectl apply -n argocd --server-side -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl apply -f argocd/application.yaml
kubectl get application -n argocd
```

L'application doit être `Synced` et `Healthy`.

Interface ArgoCD (utilisateur `admin`) :

```bash
kubectl port-forward -n argocd svc/argocd-server 8443:443
kubectl get secret argocd-initial-admin-secret -n argocd -o jsonpath="{.data.password}" | base64 -d
```

## 6. Vérification

```bash
kubectl get pods,svc,pvc,hpa -n streaming-app
LB=$(kubectl get svc gateway -n streaming-app -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')
curl "http://$LB/health"
```

Le nom DNS du Load Balancer peut mettre quelques minutes à répondre. Ensuite : [monitoring](monitoring.md), puis [tests](tests.md).

## Problèmes rencontrés

| Symptôme | Cause | Solution |
|---|---|---|
| `kubectl get nodes` est vide alors que les instances EC2 tournent | Les nœuds ont démarré pendant que le lab refusait leurs droits AWS | Redémarrer les instances : `aws ec2 reboot-instances --instance-ids <id-1> <id-2>` |
| `ebs-csi-controller` plante et les volumes ne s'attachent pas (`no EC2 IMDS role found`) | Les pods ne peuvent pas lire les droits du nœud : la limite de sauts réseau vaut 1 | Pour chaque nœud : `aws ec2 modify-instance-metadata-options --instance-id <id> --http-put-response-hop-limit 2 --http-tokens required` |
| Le HPA monte, puis le gateway revient à 1 pod | ArgoCD rétablit le `replicas: 1` du chart | Commande ci-dessous |

```bash
kubectl patch application streaming-app -n argocd --type merge -p '{"spec":{"ignoreDifferences":[{"group":"apps","kind":"Deployment","name":"gateway","jsonPointers":["/spec/replicas"]}],"syncPolicy":{"syncOptions":["CreateNamespace=true","RespectIgnoreDifferences=true"]}}}'
```

Ces réglages sont à refaire si les nœuds ou le cluster sont recréés.

## Budget

Le crédit du Learner Lab est limité à 50 $ et se suit dans l'interface AWS Academy. L'alerte AWS Budgets ne fait pas partie du code Terraform : elle se crée dans la console AWS, si le lab l'autorise.
