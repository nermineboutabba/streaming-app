# AWS Academy Learner Lab interdit la création de rôles IAM, OIDC et KMS.
# On réutilise le rôle pré-existant LabRole.
data "aws_iam_role" "lab_role" {
  name = var.lab_role_name
}

module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 20.0"

  cluster_name    = var.cluster_name
  cluster_version = "1.32"

  vpc_id                         = module.vpc.vpc_id
  subnet_ids                     = module.vpc.private_subnets
  cluster_endpoint_public_access = true

  # Restrictions AWS Academy : pas de création IAM / OIDC / KMS / CloudWatch Logs
  create_iam_role             = false
  iam_role_arn                = data.aws_iam_role.lab_role.arn
  enable_irsa                 = false
  create_kms_key              = false
  cluster_encryption_config   = {}
  create_cloudwatch_log_group = false
  cluster_enabled_log_types   = []

  # Donne automatiquement les droits admin EKS à l'utilisateur Terraform courant
  enable_cluster_creator_admin_permissions = true

  eks_managed_node_groups = {
    default = {
      name           = "${var.cluster_name}-nodes"
      create_iam_role = false
      iam_role_arn   = data.aws_iam_role.lab_role.arn

      instance_types = ["t3.medium"]
      min_size       = 1
      max_size       = 3
      desired_size   = 2
    }
  }

  cluster_addons = {
    coredns            = { most_recent = true }
    kube-proxy         = { most_recent = true }
    vpc-cni            = { most_recent = true }
    aws-ebs-csi-driver = { most_recent = true }
  }
}
