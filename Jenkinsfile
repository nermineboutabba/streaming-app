pipeline {
    agent any

    parameters {
        booleanParam(
            name: 'PUSH_TO_ECR',
            defaultValue: true,
            description: 'Push scanned images to Amazon ECR (uncheck for local dry-run before ECR repos exist)'
        )
        string(
            name: 'AWS_REGION',
            defaultValue: 'us-east-1',
            description: 'AWS region hosting the 4 Amazon ECR repositories (us-east-1 for AWS Academy Learner Lab)'
        )
    }

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    environment {
        DOCKER_BUILDKIT = '0'
    }

    stages {
        stage('Checkout & Version') {
            steps {
                checkout scm
                script {
                    env.GIT_SHORT_SHA = sh(
                        script: 'git rev-parse --short=7 HEAD',
                        returnStdout: true
                    ).trim()
                    env.IMAGE_TAG = "${env.BUILD_NUMBER}-${env.GIT_SHORT_SHA}"
                    echo "Building streaming-app microservices with tag: ${env.IMAGE_TAG}"
                }
            }
        }

        stage('Build Docker Images') {
            parallel {
                stage('Build gateway') {
                    steps {
                        sh "docker build -f gateway/Dockerfile -t streaming-gateway:${env.IMAGE_TAG} -t streaming-gateway:latest ."
                    }
                }
                stage('Build user-service') {
                    steps {
                        sh "docker build -f user-service/Dockerfile -t streaming-user:${env.IMAGE_TAG} -t streaming-user:latest ."
                    }
                }
                stage('Build video-service') {
                    steps {
                        sh "docker build -f video-service/Dockerfile -t streaming-video:${env.IMAGE_TAG} -t streaming-video:latest ."
                    }
                }
                stage('Build interaction-service') {
                    steps {
                        sh "docker build -f interaction-service/Dockerfile -t streaming-interaction:${env.IMAGE_TAG} -t streaming-interaction:latest ."
                    }
                }
            }
        }

        stage('Trivy Security Scan (Fail on CRITICAL)') {
            steps {
                script {
                    sh 'trivy image --download-db-only --no-progress || echo "Using cached Trivy DB"'
                    def repos = ['streaming-gateway', 'streaming-user', 'streaming-video', 'streaming-interaction']
                    for (repo in repos) {
                        echo "=== Scanning ${repo}:${env.IMAGE_TAG} with Trivy ==="
                        sh """
                            trivy image \
                              --skip-db-update \
                              --scanners vuln \
                              --exit-code 1 \
                              --severity CRITICAL \
                              --no-progress \
                              ${repo}:${env.IMAGE_TAG}
                        """
                    }
                }
            }
        }

        stage('Push Images to Amazon ECR') {
            when {
                expression { return params.PUSH_TO_ECR }
            }
            steps {
                withCredentials([
                    string(credentialsId: 'aws-access-key-id', variable: 'AWS_ACCESS_KEY_ID'),
                    string(credentialsId: 'aws-secret-access-key', variable: 'AWS_SECRET_ACCESS_KEY'),
                    string(credentialsId: 'aws-session-token', variable: 'AWS_SESSION_TOKEN'),
                    string(credentialsId: 'aws-account-id', variable: 'AWS_ACCOUNT_ID')
                ]) {
                    script {
                        def ecrRegistry = "${AWS_ACCOUNT_ID}.dkr.ecr.${params.AWS_REGION}.amazonaws.com"
                        def repos = ['streaming-gateway', 'streaming-user', 'streaming-video', 'streaming-interaction']

                        sh """
                            aws ecr get-login-password --region ${params.AWS_REGION} \
                              | docker login --username AWS --password-stdin ${ecrRegistry}
                        """

                        for (repo in repos) {
                            sh """
                                docker tag ${repo}:${env.IMAGE_TAG} ${ecrRegistry}/${repo}:${env.IMAGE_TAG}
                                docker tag ${repo}:${env.IMAGE_TAG} ${ecrRegistry}/${repo}:latest
                            """
                            retry(4) {
                                sh """
                                    docker push ${ecrRegistry}/${repo}:${env.IMAGE_TAG}
                                    docker push ${ecrRegistry}/${repo}:latest
                                """
                            }
                        }

                        sh "docker logout ${ecrRegistry}"
                    }
                }
            }
        }
    }

    post {
        success {
            echo "✅ Pipeline succeeded! Tag: ${env.IMAGE_TAG} (PUSH_TO_ECR=${params.PUSH_TO_ECR})"
        }
        failure {
            echo "❌ Pipeline failed! Check Build or Trivy CRITICAL vulnerability scan logs."
        }
    }
}
