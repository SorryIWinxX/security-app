# Terraform cannot delete the root user's access keys: only root can, from the console.
# The baseline detects them instead (Config rule iam-root-access-key-check) and alarms on any root use.
resource "aws_iam_account_password_policy" "this" {
  minimum_password_length        = 14
  max_password_age               = 90
  password_reuse_prevention      = 24
  require_uppercase_characters   = true
  require_lowercase_characters   = true
  require_numbers                = true
  require_symbols                = true
  allow_users_to_change_password = true
}

resource "aws_accessanalyzer_analyzer" "this" {
  for_each = var.security_regions

  region        = each.key
  analyzer_name = "${var.name}-external-access"
  type          = "ACCOUNT"
}

resource "aws_ebs_encryption_by_default" "this" {
  for_each = var.security_regions

  region  = each.key
  enabled = true
}
