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

run "waf" {
  command = plan

  assert {
    condition = (
      aws_wafv2_web_acl.this["cloudfront"].scope == "CLOUDFRONT" &&
      aws_wafv2_web_acl.this["cloudfront"].region == "us-east-1" &&
      aws_wafv2_web_acl.this["alb"].scope == "REGIONAL"
    )
    error_message = "One web ACL for CloudFront, in us-east-1, and one for the ALB."
  }

  assert {
    condition = alltrue(flatten([
      for acl in aws_wafv2_web_acl.this : [
        for name in ["AWSManagedRulesSQLiRuleSet", "AWSManagedRulesKnownBadInputsRuleSet", "AWSManagedRulesCommonRuleSet"] :
        length([for r in acl.rule : r if r.name == name && length(r.override_action[0].none) == 1]) == 1
      ]
    ]))
    error_message = "The managed groups must keep their BLOCK action."
  }

  assert {
    condition = alltrue([
      for acl in aws_wafv2_web_acl.this : toset(flatten([
        for r in acl.rule : [
          for g in r.statement[0].managed_rule_group_statement : [for o in g.rule_action_override : o.name]
        ]
      ])) == toset(["SizeRestrictions_BODY", "NoUserAgent_HEADER"])
    ])
    error_message = "Only the two documented rules may be in COUNT."
  }

  assert {
    condition = alltrue([
      for acl in aws_wafv2_web_acl.this : anytrue(flatten([
        for r in acl.rule : [
          for s in r.statement[0].rate_based_statement :
          s.limit == 1000 && s.evaluation_window_sec == 300 && s.aggregate_key_type == "IP" &&
          one(s.scope_down_statement[0].byte_match_statement).search_string == "/api/auth/" && length(r.action[0].block) == 1
        ]
      ]))
    ])
    error_message = "The auth endpoint is limited to 1000 requests per 5 minutes and IP."
  }

  assert {
    condition = alltrue([
      for acl in aws_wafv2_web_acl.this : alltrue([
        for r in acl.rule :
        toset(r.statement[0].and_statement[0].statement[0].not_statement[0].statement[0].geo_match_statement[0].country_codes) == toset(["CO", "PE", "US"]) && length(r.action[0].block) == 1
        if r.name == "geo-restriction"
      ])
    ])
    error_message = "Only CO, PE and US are allowed."
  }
}

run "home_region_outside_us_east_1" {
  command = plan

  variables {
    region             = "sa-east-1"
    availability_zones = ["sa-east-1a", "sa-east-1c"]
  }

  assert {
    condition = (
      aws_wafv2_web_acl.this["cloudfront"].region == "us-east-1" &&
      aws_kms_key.this["edge"].region == "us-east-1" &&
      aws_kms_key.this["logs"].region == "sa-east-1"
    )
    error_message = "The CloudFront WAF and the key of its logs stay in us-east-1."
  }
}

run "rejects_broad_geo_exceptions" {
  command = plan

  variables {
    geo_exception_cidrs = ["0.0.0.0/0"]
  }

  expect_failures = [var.geo_exception_cidrs]
}
