# The same rules for CloudFront and the ALB. The reason for each one is in docs/terraform/waf.md.
locals {
  web_acls = {
    cloudfront = { scope = "CLOUDFRONT", region = "us-east-1", kms_key = "edge" }
    alb        = { scope = "REGIONAL", region = var.region, kms_key = "logs" }
  }

  # Rules of the Common Rule Set that only count. The others keep the BLOCK action set by AWS.
  common_rules_in_count = ["SizeRestrictions_BODY", "NoUserAgent_HEADER"]
}

resource "aws_wafv2_ip_set" "geo_exceptions" {
  for_each = local.web_acls

  region             = each.value.region
  name               = "${var.name}-${each.key}-geo-exceptions"
  description        = "Ranges exempt from the country rule only"
  scope              = each.value.scope
  ip_address_version = "IPV4"
  addresses          = var.geo_exception_cidrs
}

resource "aws_wafv2_web_acl" "this" {
  for_each = local.web_acls

  region = each.value.region
  name   = "${var.name}-${each.key}"
  scope  = each.value.scope

  default_action {
    allow {}
  }

  rule {
    name     = "geo-restriction"
    priority = 0

    action {
      block {}
    }

    statement {
      and_statement {
        statement {
          not_statement {
            statement {
              geo_match_statement {
                country_codes = var.allowed_countries
              }
            }
          }
        }

        statement {
          not_statement {
            statement {
              ip_set_reference_statement {
                arn = aws_wafv2_ip_set.geo_exceptions[each.key].arn
              }
            }
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "geo-restriction"
      sampled_requests_enabled   = true
    }
  }

  rule {
    name     = "auth-rate-limit"
    priority = 10

    action {
      block {}
    }

    statement {
      rate_based_statement {
        limit                 = 1000
        evaluation_window_sec = 300
        aggregate_key_type    = "IP"

        scope_down_statement {
          byte_match_statement {
            search_string         = var.auth_path
            positional_constraint = "STARTS_WITH"

            field_to_match {
              uri_path {}
            }

            text_transformation {
              priority = 0
              type     = "URL_DECODE"
            }

            text_transformation {
              priority = 1
              type     = "NORMALIZE_PATH"
            }

            text_transformation {
              priority = 2
              type     = "LOWERCASE"
            }
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "auth-rate-limit"
      sampled_requests_enabled   = true
    }
  }

  rule {
    name     = "AWSManagedRulesCommonRuleSet"
    priority = 20

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        vendor_name = "AWS"
        name        = "AWSManagedRulesCommonRuleSet"

        dynamic "rule_action_override" {
          for_each = local.common_rules_in_count

          content {
            name = rule_action_override.value

            action_to_use {
              count {}
            }
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "AWSManagedRulesCommonRuleSet"
      sampled_requests_enabled   = true
    }
  }

  # SizeRestrictions_BODY only counts so that uploads work. This rule reads its label and still blocks
  # large bodies everywhere else; without it, padding a body would hide the attack from the other rules.
  rule {
    name     = "large-body-outside-uploads"
    priority = 25

    action {
      block {}
    }

    statement {
      and_statement {
        statement {
          label_match_statement {
            scope = "LABEL"
            key   = "awswaf:managed:aws:core-rule-set:SizeRestrictions_Body"
          }
        }

        statement {
          not_statement {
            statement {
              byte_match_statement {
                search_string         = var.upload_path
                positional_constraint = "STARTS_WITH"

                field_to_match {
                  uri_path {}
                }

                text_transformation {
                  priority = 0
                  type     = "URL_DECODE"
                }

                text_transformation {
                  priority = 1
                  type     = "NORMALIZE_PATH"
                }

                text_transformation {
                  priority = 2
                  type     = "LOWERCASE"
                }
              }
            }
          }
        }
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "large-body-outside-uploads"
      sampled_requests_enabled   = true
    }
  }

  # override_action none = keep the action AWS sets for each rule (BLOCK).
  rule {
    name     = "AWSManagedRulesSQLiRuleSet"
    priority = 30

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        vendor_name = "AWS"
        name        = "AWSManagedRulesSQLiRuleSet"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "AWSManagedRulesSQLiRuleSet"
      sampled_requests_enabled   = true
    }
  }

  rule {
    name     = "AWSManagedRulesKnownBadInputsRuleSet"
    priority = 40

    override_action {
      none {}
    }

    statement {
      managed_rule_group_statement {
        vendor_name = "AWS"
        name        = "AWSManagedRulesKnownBadInputsRuleSet"
      }
    }

    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "AWSManagedRulesKnownBadInputsRuleSet"
      sampled_requests_enabled   = true
    }
  }

  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name                = "${var.name}-${each.key}"
    sampled_requests_enabled   = true
  }
}

# AWS requires the "aws-waf-logs-" prefix.
resource "aws_cloudwatch_log_group" "waf" {
  for_each = local.web_acls

  region            = each.value.region
  name              = "aws-waf-logs-${var.name}-${each.key}"
  retention_in_days = var.log_retention_days
  kms_key_id        = aws_kms_key.this[each.value.kms_key].arn
}

resource "aws_wafv2_web_acl_logging_configuration" "this" {
  for_each = local.web_acls

  region                  = each.value.region
  resource_arn            = aws_wafv2_web_acl.this[each.key].arn
  log_destination_configs = [aws_cloudwatch_log_group.waf[each.key].arn]

  redacted_fields {
    single_header {
      name = "authorization"
    }
  }

  redacted_fields {
    single_header {
      name = "cookie"
    }
  }
}
