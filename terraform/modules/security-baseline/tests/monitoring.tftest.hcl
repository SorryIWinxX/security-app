# No AWS account: the provider is mocked, and every run is a plan.
mock_provider "aws" {
  override_during = plan

  mock_resource "aws_db_instance" {
    defaults = {
      address = "db.example.internal"
      master_user_secret = [{
        secret_arn    = "arn:aws:secretsmanager:us-east-1:111122223333:secret:rds-example"
        kms_key_id    = "example"
        secret_status = "active"
      }]
    }
  }

  mock_resource "aws_kms_key" {
    defaults = { arn = "arn:aws:kms:us-east-1:111122223333:key/example" }
  }

  mock_resource "aws_ecr_repository" {
    defaults = { arn = "arn:aws:ecr:us-east-1:111122223333:repository/example" }
  }

  mock_resource "aws_cloudwatch_log_group" {
    defaults = { arn = "arn:aws:logs:us-east-1:111122223333:log-group:example" }
  }

  mock_resource "aws_s3_bucket" {
    defaults = { arn = "arn:aws:s3:::example" }
  }
}

variables {
  name                     = "fleetsec-test"
  account_id               = "111122223333"
  region                   = "us-east-1"
  availability_zones       = ["us-east-1a", "us-east-1b"]
  alb_certificate_arn      = "arn:aws:acm:us-east-1:111122223333:certificate/alb"
  frontend_certificate_arn = "arn:aws:acm:us-east-1:111122223333:certificate/frontend"
  frontend_domain          = "app.fleetsec.example"

  services = {
    api    = { image_tag = "1.0.0", path_patterns = ["/api/*"], db_access = true, s3_access = true }
    worker = { image_tag = "1.0.0" }
  }
}

run "cloudtrail" {
  command = plan

  assert {
    condition = (
      aws_cloudtrail.this.is_multi_region_trail &&
      aws_cloudtrail.this.enable_log_file_validation &&
      aws_cloudtrail.this.include_global_service_events
    )
    error_message = "The trail must be multi-region with log file validation."
  }

  assert {
    condition = anytrue(flatten([
      for s in aws_cloudtrail.this.advanced_event_selector : [
        for f in s.field_selector : f.field == "resources.type" && contains(coalesce(f.equals, []), "AWS::S3::Object")
      ]
    ]))
    error_message = "The trail must record S3 data events."
  }
}

run "alarms" {
  command = plan

  assert {
    condition = alltrue([
      for name, text in {
        root_usage             = "\"Root\""
        iam_changes            = "AttachRolePolicy"
        security_group_changes = "AuthorizeSecurityGroupIngress"
        kms_rotation_disabled  = "DisableKeyRotation"
      } : strcontains(aws_cloudwatch_log_metric_filter.trail[name].pattern, text)
    ])
    error_message = "Root, IAM, security group and DisableKeyRotation filters are required."
  }

  # A filter whose metric name does not match its alarm would never fire.
  assert {
    condition = alltrue([
      for k, a in aws_cloudwatch_metric_alarm.trail :
      a.metric_name == aws_cloudwatch_log_metric_filter.trail[k].metric_transformation[0].name &&
      a.namespace == aws_cloudwatch_log_metric_filter.trail[k].metric_transformation[0].namespace &&
      length(a.alarm_actions) == 1
    ])
    error_message = "Every filter needs an alarm on its own metric that notifies SNS."
  }
}

run "config" {
  command = plan

  assert {
    condition     = alltrue([for s in aws_config_configuration_recorder_status.this : s.is_enabled])
    error_message = "The recorder must be on."
  }

  assert {
    condition = length(setsubtract([
      "CLOUD_TRAIL_ENABLED", "ENCRYPTED_VOLUMES", "GUARDDUTY_ENABLED_CENTRALIZED",
      "S3_BUCKET_PUBLIC_READ_PROHIBITED", "IAM_PASSWORD_POLICY", "ROOT_ACCOUNT_MFA_ENABLED", "IAM_ROOT_ACCESS_KEY_CHECK",
    ], [for r in aws_config_config_rule.this : r.source[0].source_identifier])) == 0
    error_message = "A required Config rule is missing."
  }
}

run "guardduty_and_securityhub" {
  command = plan

  assert {
    condition     = toset(keys(aws_guardduty_detector.this)) == var.security_regions && alltrue([for d in aws_guardduty_detector.this : d.enable])
    error_message = "GuardDuty must be on in every region of the list."
  }

  assert {
    condition = alltrue(flatten([
      for region in var.security_regions : [
        for f in ["S3_DATA_EVENTS", "EBS_MALWARE_PROTECTION"] : aws_guardduty_detector_feature.this["${region}/${f}"].status == "ENABLED"
      ]
    ]))
    error_message = "S3 Protection and Malware Protection must be on in every region."
  }

  assert {
    condition = (
      jsondecode(aws_cloudwatch_event_rule.guardduty_high["us-east-1"].event_pattern).detail.severity[0].numeric == [">=", 7] &&
      length(aws_cloudwatch_event_target.guardduty_forward) == length(var.security_regions) - 1
    )
    error_message = "HIGH findings of every region must reach the home region."
  }

  assert {
    condition = alltrue([
      for s in ["aws-foundational-security-best-practices/v/1.0.0", "cis-aws-foundations-benchmark/v/1.4.0"] :
      anytrue([for x in aws_securityhub_standards_subscription.this : endswith(x.standards_arn, s)])
    ])
    error_message = "Security Hub needs FSBP and CIS v1.4.0."
  }
}
