variable "aws_region" {
  description = "Région AWS cible (AWS Academy Learner Lab)"
  type        = string
  default     = "us-east-1"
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

variable "lab_role_name" {
  description = "Nom du rôle IAM pré-créé dans AWS Academy Learner Lab"
  type        = string
  default     = "LabRole"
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
