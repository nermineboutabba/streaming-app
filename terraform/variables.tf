variable "aws_region" {
  description = "Région AWS cible (alignée sur le Jenkinsfile)"
  type        = string
  default     = "eu-west-3"
}

variable "project_name" {
  description = "Nom du projet"
  type        = string
  default     = "streaming-app"
}

variable "cluster_name" {
  description = "Nom du cluster Amazon EKS"
  type        = string
  default     = "streaming-app-eks"
}

variable "ecr_repositories" {
  description = "Noms exacts des 4 dépôts ECR attendus par le Jenkinsfile"
  type        = list(string)
  default = [
    "streaming-gateway",
    "streaming-user",
    "streaming-video",
    "streaming-interaction"
  ]
}

variable "budget_limit_usd" {
  description = "Plafond mensuel AWS Budgets en USD"
  type        = string
  default     = "15"
}

variable "budget_emails" {
  description = "Liste des 3 e-mails de l'équipe pour les alertes AWS Budgets"
  type        = list(string)
  default = [
    "nermine@example.com",
    "chourouk@example.com",
    "farah@example.com"
  ]
}