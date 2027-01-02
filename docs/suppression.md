# Suppression des ressources AWS

À exécuter après **chaque** session, avant la fin des 4 heures du Learner Lab : ensuite, les clés AWS expirent. L'ordre est important : le Load Balancer et les volumes EBS sont créés par Kubernetes, pas par Terraform. S'ils restent en place, `terraform destroy` peut se bloquer et ils continuent d'être facturés.

Avant de commencer : vérifier que toutes les [captures](captures/README.md) sont prises, et que `kubectl` vise le bon cluster.

```bash
kubectl config current-context
```

## 1. Supprimer l'application et le Load Balancer

Sans le `finalizer` d'ArgoCD, supprimer l'`Application` ne supprime pas ses ressources. On supprime donc aussi le namespace, ce qui efface les pods, le Load Balancer et les PVC (donc **les données**).

```bash
kubectl delete application streaming-app -n argocd
kubectl delete namespace streaming-app
```

## 2. Supprimer le monitoring

```bash
kubectl delete -k monitoring/
helm uninstall monitoring -n monitoring
kubectl delete namespace monitoring
```

## 3. Vérifier que tout est libéré

```bash
kubectl get svc -A | grep LoadBalancer
kubectl get pvc,pv -A
```

La première commande ne doit rien lister, la seconde doit répondre `No resources found`. Sinon, attendre une minute et recommencer.

## 4. Détruire l'infrastructure

À lancer depuis le poste qui a exécuté `terraform apply` : lui seul possède le fichier `terraform.tfstate`.

```bash
cd terraform
terraform destroy
```

Cette commande supprime aussi les 4 dépôts ECR avec leurs images : il faudra relancer Jenkins avant un nouveau déploiement. Le rôle `LabRole` appartient à AWS Academy et reste en place. Une alerte AWS Budgets créée dans la console se supprime dans la console.

## 5. Contrôler dans AWS

Région `us-east-1`. Chaque commande doit renvoyer une liste vide.

```bash
export AWS_DEFAULT_REGION=us-east-1
aws eks list-clusters
aws ec2 describe-instances --filters "Name=instance-state-name,Values=pending,running,stopping,stopped" --query "Reservations[].Instances[].InstanceId"
aws elb describe-load-balancers --query "LoadBalancerDescriptions[].LoadBalancerName"
aws elbv2 describe-load-balancers --query "LoadBalancers[].LoadBalancerName"
aws ec2 describe-nat-gateways --filter "Name=state,Values=pending,available" --query "NatGateways[].NatGatewayId"
aws ec2 describe-volumes --query "Volumes[].VolumeId"
aws ec2 describe-addresses --query "Addresses[].PublicIp"
aws ecr describe-repositories --query "repositories[].repositoryName"
```

Vérifier aussi dans la console, puis prendre la capture de la console vide.
