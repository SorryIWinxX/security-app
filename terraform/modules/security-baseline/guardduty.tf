resource "aws_guardduty_detector" "this" {
  # checkov:skip=CKV2_AWS_3: one account without AWS Organizations; the detector is enabled in every region of security_regions | 2026-12-29 | SorryIWinxX

  for_each = var.security_regions

  region                       = each.key
  enable                       = true
  finding_publishing_frequency = "FIFTEEN_MINUTES"
}

# EBS_MALWARE_PROTECTION scans the EBS volumes of EC2 and of containers on EC2. It does not cover Fargate.
locals {
  guardduty_features = {
    for pair in setproduct(var.security_regions, ["S3_DATA_EVENTS", "EBS_MALWARE_PROTECTION", "RDS_LOGIN_EVENTS"]) :
    "${pair[0]}/${pair[1]}" => { region = pair[0], name = pair[1] }
  }

  # 7.0 is the start of HIGH; CRITICAL starts at 9.0.
  guardduty_high_pattern = jsonencode({
    source      = ["aws.guardduty"]
    detail-type = ["GuardDuty Finding"]
    detail      = { severity = [{ numeric = [">=", 7] }] }
  })

  home_event_bus_arn = "arn:aws:events:${var.region}:${var.account_id}:event-bus/default"
}

resource "aws_guardduty_detector_feature" "this" {
  for_each = local.guardduty_features

  region      = each.value.region
  detector_id = aws_guardduty_detector.this[each.value.region].id
  name        = each.value.name
  status      = "ENABLED"
}

# Findings appear in the region where they happen and SNS must be in the region of the rule. So every
# region forwards its findings to the home region, and one rule there publishes to SNS.
resource "aws_cloudwatch_event_rule" "guardduty_high" {
  for_each = var.security_regions

  region        = each.key
  name          = "${var.name}-guardduty-high"
  description   = "GuardDuty findings of HIGH severity or above"
  event_pattern = local.guardduty_high_pattern
}

resource "aws_cloudwatch_event_target" "guardduty_forward" {
  for_each = setsubtract(var.security_regions, [var.region])

  region    = each.key
  rule      = aws_cloudwatch_event_rule.guardduty_high[each.key].name
  target_id = "home-region"
  arn       = local.home_event_bus_arn
  role_arn  = aws_iam_role.events_forward.arn
}

resource "aws_cloudwatch_event_target" "guardduty_sns" {
  rule      = aws_cloudwatch_event_rule.guardduty_high[var.region].name
  target_id = "security-alerts"
  arn       = aws_sns_topic.alerts.arn
}

resource "aws_iam_role" "events_forward" {
  name = "${var.name}-events-forward"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "events.amazonaws.com" }
      Action    = "sts:AssumeRole"
      Condition = { StringEquals = { "aws:SourceAccount" = var.account_id } }
    }]
  })
}

resource "aws_iam_role_policy" "events_forward" {
  name = "put-events-home-region"
  role = aws_iam_role.events_forward.name
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["events:PutEvents"]
      Resource = local.home_event_bus_arn
    }]
  })
}
