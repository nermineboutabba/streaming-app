# Déploiement sur AWS

> **Coût :** le cluster est facturé dès sa création, environ 5 à 6 $ par jour. Suivre la [procédure de suppression](suppression.md) à la fin de chaque session.

## Prérequis

AWS CLI v2, Terraform 1.5 ou plus, `kubectl`, Helm 3, et un utilisateur IAM autorisé (jamais le compte root).

```bash
aws configure
aws sts get-caller-identity
```

## 1. Infrastructure (Terraform)

Créer `terraform/terraform.tfvars` (ignoré par Git) avec les vraies adresses de l'équipe :

```hcl
budget_emails = ["<email-1>", "<email-2>", "<email-3>"]
```

```bash
cd terraform
terraform init
terraform apply -target=aws_ecr_repository.microservices   # dépôts ECR seuls, avant le premier push Jenkins
terraform plan
terraform apply                                            # VPC, EKS, IAM et budget
cd ..
aws eks update-kubeconfig --region eu-west-3 --name streaming-app-eks
kubectl get nodes
```

## 2. Metrics Server

Le HPA en a besoin et EKS ne l'installe pas par défaut.

```bash
kubectl get deployment metrics-server -n kube-system
```

S'il est absent :

```bash
aws eks create-addon --region eu-west-3 --cluster-name streaming-app-eks --addon-name metrics-server
kubectl top nodes
```

## 3. Secret de l'application

```bash
kubectl create namespace streaming-app
kubectl create secret generic streaming-app-secret -n streaming-app \
  --from-literal=JWT_SECRET="$(openssl rand -hex 32)"
```

## 4. ArgoCD et application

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

## 5. Vérification

```bash
kubectl get pods,svc,pvc,hpa -n streaming-app
LB=$(kubectl get svc gateway -n streaming-app -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')
curl "http://$LB/health"
```

Le nom DNS du Load Balancer peut mettre quelques minutes à répondre. Ensuite : [monitoring](monitoring.md), puis [tests](tests.md).
