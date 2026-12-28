# The >= 80% score of the brief is a target: it can only be measured in a real account.
resource "aws_securityhub_account" "this" {
  enable_default_standards = false
}

resource "aws_securityhub_standards_subscription" "this" {
  for_each = {
    fsbp   = "aws-foundational-security-best-practices/v/1.0.0"
    cis-14 = "cis-aws-foundations-benchmark/v/1.4.0"
  }

  standards_arn = "arn:aws:securityhub:${var.region}::standards/${each.value}"

  depends_on = [aws_securityhub_account.this, aws_config_configuration_recorder_status.this]
}
