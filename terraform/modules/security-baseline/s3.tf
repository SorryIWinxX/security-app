# "logs" keeps the evidence (CloudTrail and flow logs) under Object Lock.
# Two kinds of log cannot go there because AWS does not support it:
#   - AWS Config does not deliver to a bucket with default Object Lock retention.
#   - S3 server access logs do not accept a destination with Object Lock, and neither they nor the ALB
#     logs support SSE-KMS. That is why "access" uses SSE-S3.
locals {
  bucket_names = { for k in ["data", "frontend", "logs", "config", "access"] : k => "${var.name}-${var.account_id}-${k}" }

  bucket_kms_key  = { data = "s3", frontend = "s3", logs = "logs", config = "logs" }
  archive_buckets = toset(["data", "logs", "config", "access"])
}

resource "aws_s3_account_public_access_block" "this" {
  account_id              = var.account_id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket" "this" {
  # checkov:skip=CKV2_AWS_62: no process reacts to new objects; CloudTrail and GuardDuty S3 Protection watch the access | 2026-12-29 | SorryIWinxX
  # checkov:skip=CKV_AWS_144: the module covers one region; losing the whole region is an accepted risk and the buckets are versioned | 2026-12-29 | SorryIWinxX
  # checkov:skip=CKV_AWS_145: data, frontend, logs and config use a CMK; access uses SSE-S3 because S3 and ALB logs do not support SSE-KMS | 2026-12-29 | SorryIWinxX

  for_each = local.bucket_names

  bucket              = each.value
  object_lock_enabled = each.key == "logs"

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_public_access_block" "this" {
  for_each = local.bucket_names

  bucket                  = aws_s3_bucket.this[each.key].id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_ownership_controls" "this" {
  for_each = local.bucket_names

  bucket = aws_s3_bucket.this[each.key].id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_versioning" "this" {
  for_each = local.bucket_names

  bucket = aws_s3_bucket.this[each.key].id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "kms" {
  for_each = local.bucket_kms_key

  bucket = aws_s3_bucket.this[each.key].id

  rule {
    bucket_key_enabled = true

    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.this[each.value].arn
    }
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "access" {
  bucket = aws_s3_bucket.this["access"].id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_object_lock_configuration" "logs" {
  bucket = aws_s3_bucket.this["logs"].id

  rule {
    default_retention {
      mode = "COMPLIANCE"
      days = var.log_lock_days
    }
  }

  depends_on = [aws_s3_bucket_versioning.this]
}

resource "aws_s3_bucket_lifecycle_configuration" "this" {
  for_each = local.bucket_names

  bucket = aws_s3_bucket.this[each.key].id

  # The frontend is left out: CloudFront cannot serve objects archived in Glacier.
  dynamic "rule" {
    for_each = contains(local.archive_buckets, each.key) ? [1] : []

    content {
      id     = "glacier-after-180-days"
      status = "Enabled"

      filter {}

      transition {
        days          = 180
        storage_class = "GLACIER"
      }
    }
  }

  rule {
    id     = "old-versions-and-uploads"
    status = "Enabled"

    filter {}

    noncurrent_version_transition {
      noncurrent_days = 180
      storage_class   = "GLACIER"
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }
  }

  depends_on = [aws_s3_bucket_versioning.this]
}

resource "aws_s3_bucket_logging" "this" {
  for_each = { for k, v in local.bucket_names : k => v if k != "access" }

  bucket        = aws_s3_bucket.this[each.key].id
  target_bucket = aws_s3_bucket.this["access"].id
  target_prefix = "s3/${each.key}/"

  depends_on = [aws_s3_bucket_policy.this]
}
