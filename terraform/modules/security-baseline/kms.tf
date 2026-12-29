# One CMK per service. The root statement is the AWS default: it lets IAM policies of this account
# grant access and avoids a key that nobody can manage. It names the account, never Principal "*".
# In a key policy, Resource "*" means "this key".
locals {
  kms_keys = {
    rds     = { region = var.region, use = "RDS storage and Performance Insights" }
    secrets = { region = var.region, use = "Secrets Manager" }
    s3      = { region = var.region, use = "S3 data and frontend buckets" }
    ecs     = { region = var.region, use = "ECR images and Fargate ephemeral storage" }
    logs    = { region = var.region, use = "CloudTrail, Config, flow logs and CloudWatch Logs" }
    sns     = { region = var.region, use = "Security alert topic" }
    edge    = { region = "us-east-1", use = "CloudFront WAF logs, which must live in us-east-1" }
  }

  kms_log_groups_statement = {
    for region in distinct([var.region, "us-east-1"]) : region => {
      Sid       = "CloudWatchLogs"
      Effect    = "Allow"
      Principal = { Service = "logs.${region}.amazonaws.com" }
      Action    = ["kms:Encrypt", "kms:Decrypt", "kms:ReEncryptFrom", "kms:ReEncryptTo", "kms:GenerateDataKey", "kms:DescribeKey"]
      Resource  = "*"
      Condition = { ArnLike = { "kms:EncryptionContext:aws:logs:arn" = "arn:aws:logs:${region}:${var.account_id}:log-group:*" } }
    }
  }

  kms_service_statements = {
    rds     = []
    secrets = []
    s3 = [{
      Sid       = "CloudFrontReadsFrontend"
      Effect    = "Allow"
      Principal = { Service = "cloudfront.amazonaws.com" }
      Action    = ["kms:Decrypt"]
      Resource  = "*"
      # The distribution depends on the bucket and the bucket on this key, so its exact ID cannot be used here.
      Condition = { ArnLike = { "aws:SourceArn" = "arn:aws:cloudfront::${var.account_id}:distribution/*" } }
    }]
    ecs = [
      {
        Sid       = "FargateDataKey"
        Effect    = "Allow"
        Principal = { Service = "fargate.amazonaws.com" }
        Action    = ["kms:GenerateDataKeyWithoutPlaintext"]
        Resource  = "*"
        Condition = { StringEquals = {
          "kms:EncryptionContext:aws:ecs:clusterAccount" = var.account_id
          "kms:EncryptionContext:aws:ecs:clusterName"    = local.cluster_name
        } }
      },
      {
        Sid       = "FargateGrant"
        Effect    = "Allow"
        Principal = { Service = "fargate.amazonaws.com" }
        Action    = ["kms:CreateGrant"]
        Resource  = "*"
        Condition = {
          StringEquals = {
            "kms:EncryptionContext:aws:ecs:clusterAccount" = var.account_id
            "kms:EncryptionContext:aws:ecs:clusterName"    = local.cluster_name
          }
          "ForAllValues:StringEquals" = { "kms:GrantOperations" = ["Decrypt"] }
        }
      },
    ]
    logs = [
      local.kms_log_groups_statement[var.region],
      {
        Sid       = "CloudTrail"
        Effect    = "Allow"
        Principal = { Service = "cloudtrail.amazonaws.com" }
        Action    = ["kms:GenerateDataKey", "kms:GenerateDataKeyWithoutPlaintext", "kms:DescribeKey", "kms:Decrypt"]
        Resource  = "*"
        Condition = { StringEquals = { "aws:SourceArn" = local.trail_arn } }
      },
      {
        Sid       = "FlowLogsAndConfigDelivery"
        Effect    = "Allow"
        Principal = { Service = ["delivery.logs.amazonaws.com", "config.amazonaws.com"] }
        Action    = ["kms:Decrypt", "kms:GenerateDataKey"]
        Resource  = "*"
        Condition = { StringEquals = { "aws:SourceAccount" = var.account_id } }
      },
    ]
    sns = [{
      Sid       = "AlertPublishers"
      Effect    = "Allow"
      Principal = { Service = ["cloudwatch.amazonaws.com", "events.amazonaws.com"] }
      Action    = ["kms:Decrypt", "kms:GenerateDataKey"]
      Resource  = "*"
      Condition = { StringEquals = { "aws:SourceAccount" = var.account_id } }
    }]
    edge = [local.kms_log_groups_statement["us-east-1"]]
  }
}

resource "aws_kms_key" "this" {
  for_each = local.kms_keys

  region                  = each.value.region
  description             = "${var.name}: ${each.value.use}"
  enable_key_rotation     = true
  rotation_period_in_days = 365
  deletion_window_in_days = 30

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = concat(
      [{
        Sid       = "AccountAdministration"
        Effect    = "Allow"
        Principal = { AWS = local.arn_iam_root }
        Action    = "kms:*"
        Resource  = "*"
      }],
      local.kms_service_statements[each.key],
    )
  })
}

resource "aws_kms_alias" "this" {
  for_each = local.kms_keys

  region        = each.value.region
  name          = "alias/${var.name}-${each.key}"
  target_key_id = aws_kms_key.this[each.key].key_id
}
