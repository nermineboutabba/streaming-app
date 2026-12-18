resource "aws_iam_user" "ci_ecr_user" {
  name = "${var.project_name}-ci-ecr"
}

resource "aws_iam_policy" "ci_ecr_policy" {
  name        = "${var.project_name}-ci-ecr-push-pull"
  description = "Moindre privilège : push/pull uniquement sur les 4 dépôts ECR du projet"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "AllowECRLogin"
        Effect   = "Allow"
        Action   = ["ecr:GetAuthorizationToken"]
        Resource = "*"
      },
      {
        Sid    = "AllowPushPullSpecificRepos"
        Effect = "Allow"
        Action = [
          "ecr:BatchCheckLayerAvailability",
          "ecr:GetDownloadUrlForLayer",
          "ecr:BatchGetImage",
          "ecr:PutImage",
          "ecr:InitiateLayerUpload",
          "ecr:UploadLayerPart",
          "ecr:CompleteLayerUpload"
        ]
        Resource = [for repo in aws_ecr_repository.microservices : repo.arn]
      }
    ]
  })
}

resource "aws_iam_user_policy_attachment" "ci_ecr_attach" {
  user       = aws_iam_user.ci_ecr_user.name
  policy_arn = aws_iam_policy.ci_ecr_policy.arn
}