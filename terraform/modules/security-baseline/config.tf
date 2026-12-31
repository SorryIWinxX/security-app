# Security Hub (Config.1) requires the service-linked role. If the account already has it, import it.
resource "aws_iam_service_linked_role" "config" {
  aws_service_name = "config.amazonaws.com"
}

resource "aws_config_configuration_recorder" "this" {
  # checkov:skip=CKV2_AWS_48: every region records all its resources; the global ones are recorded only in the home region to avoid duplicates | 2026-12-29 | SorryIWinxX

  for_each = var.security_regions

  region   = each.key
  name     = var.name
  role_arn = aws_iam_service_linked_role.config.arn

  # IAM and other global types are recorded once, in the home region.
  recording_group {
    all_supported                 = true
    include_global_resource_types = each.key == var.region
  }
}

resource "aws_config_delivery_channel" "this" {
  for_each = var.security_regions

  region         = each.key
  name           = var.name
  s3_bucket_name = aws_s3_bucket.this["config"].id
  s3_kms_key_arn = aws_kms_key.this["logs"].arn

  depends_on = [aws_config_configuration_recorder.this, aws_s3_bucket_policy.this]
}

resource "aws_config_configuration_recorder_status" "this" {
  for_each = var.security_regions

  region     = each.key
  name       = aws_config_configuration_recorder.this[each.key].name
  is_enabled = true

  depends_on = [aws_config_delivery_channel.this]
}

locals {
  # The first six come from the brief. The others cover what Terraform cannot fix (root access keys)
  # or what somebody could undo by hand.
  config_rules = {
    cloudtrail-enabled               = { identifier = "CLOUD_TRAIL_ENABLED" }
    encrypted-volumes                = { identifier = "ENCRYPTED_VOLUMES" }
    guardduty-enabled-centralized    = { identifier = "GUARDDUTY_ENABLED_CENTRALIZED" }
    s3-bucket-public-read-prohibited = { identifier = "S3_BUCKET_PUBLIC_READ_PROHIBITED" }
    root-account-mfa-enabled         = { identifier = "ROOT_ACCOUNT_MFA_ENABLED" }
    iam-password-policy = {
      identifier = "IAM_PASSWORD_POLICY"
      parameters = {
        RequireUppercaseCharacters = "true"
        RequireLowercaseCharacters = "true"
        RequireSymbols             = "true"
        RequireNumbers             = "true"
        MinimumPasswordLength      = "14"
        PasswordReusePrevention    = "24"
        MaxPasswordAge             = "90"
      }
    }

    iam-root-access-key-check        = { identifier = "IAM_ROOT_ACCESS_KEY_CHECK" }
    cmk-backing-key-rotation-enabled = { identifier = "CMK_BACKING_KEY_ROTATION_ENABLED" }
    restricted-ssh                   = { identifier = "INCOMING_SSH_DISABLED" }
  }
}

resource "aws_config_config_rule" "this" {
  for_each = local.config_rules

  name             = each.key
  input_parameters = try(jsonencode(each.value.parameters), null)

  source {
    owner             = "AWS"
    source_identifier = each.value.identifier
  }

  depends_on = [aws_config_configuration_recorder_status.this]
}
