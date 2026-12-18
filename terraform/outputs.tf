output "aws_account_id" {
  description = "AWS Account ID à transmettre à Nermine"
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

output "ci_iam_user_name" {
  description = "Nom de l'utilisateur IAM dédié à la CI Jenkins"
  value       = aws_iam_user.ci_ecr_user.name
}

output "cluster_name" {
  description = "Nom du cluster EKS"
  value       = module.eks.cluster_name
}

output "cluster_endpoint" {
  description = "Endpoint API du cluster EKS"
  value       = module.eks.cluster_endpoint
}