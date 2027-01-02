output "aws_account_id" {
  description = "AWS Account ID"
  value       = data.aws_caller_identity.current.account_id
}

output "aws_region" {
  description = "Région AWS utilisée"
  value       = var.aws_region
}

output "ecr_repository_urls" {
  description = "URLs des 4 dépôts ECR"
  value       = { for k, v in aws_ecr_repository.microservices : k => v.repository_url }
}

output "cluster_name" {
  description = "Nom du cluster EKS"
  value       = aws_eks_cluster.main.name
}

output "cluster_endpoint" {
  description = "Endpoint API du cluster EKS"
  value       = aws_eks_cluster.main.endpoint
}

output "kubeconfig_command" {
  description = "Commande pour configurer kubectl"
  value       = "aws eks update-kubeconfig --region ${var.aws_region} --name ${aws_eks_cluster.main.name}"
}
