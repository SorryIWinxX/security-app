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

  mock_resource "aws_cloudfront_distribution" {
    defaults = { arn = "arn:aws:cloudfront::111122223333:distribution/EXAMPLE" }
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

run "password_policy" {
  command = plan

  assert {
    condition = (
      aws_iam_account_password_policy.this.minimum_password_length == 14 &&
      aws_iam_account_password_policy.this.max_password_age == 90 &&
      aws_iam_account_password_policy.this.password_reuse_prevention == 24
    )
    error_message = "The password policy must be 14 characters, 90 days and 24 remembered."
  }
}

run "ecs_least_privilege" {
  command = plan

  assert {
    condition = alltrue(flatten([
      for p in concat(values(aws_iam_role_policy.execution), values(aws_iam_role_policy.task_db_secret), values(aws_iam_role_policy.task_s3)) : [
        for s in jsondecode(p.policy).Statement : [for a in s.Action : !strcontains(a, "*")]
      ]
    ]))
    error_message = "ECS roles must not use wildcard actions."
  }

  assert {
    condition = alltrue(flatten([
      for p in concat(values(aws_iam_role_policy.execution), values(aws_iam_role_policy.task_db_secret), values(aws_iam_role_policy.task_s3)) : [
        for s in jsondecode(p.policy).Statement : s.Resource != "*" || s.Action == ["ecr:GetAuthorizationToken"]
      ]
    ]))
    error_message = "Only ecr:GetAuthorizationToken may use Resource \"*\"."
  }

  assert {
    condition     = keys(aws_iam_role_policy.task_db_secret) == ["api"] && keys(aws_iam_role_policy.task_s3) == ["api"]
    error_message = "A service without db_access or s3_access must not get those permissions."
  }
}

run "kms_rotation_and_policies" {
  command = plan

  assert {
    condition     = alltrue([for k in aws_kms_key.this : k.enable_key_rotation && k.rotation_period_in_days == 365])
    error_message = "Every CMK must rotate once a year."
  }

  assert {
    condition     = length(setintersection(keys(aws_kms_key.this), ["rds", "s3", "ecs"])) == 3
    error_message = "RDS, S3 and ECS need their own CMK."
  }

  assert {
    condition = alltrue(flatten([
      for k in aws_kms_key.this : [
        for s in jsondecode(k.policy).Statement : s.Principal != "*" && try(s.Principal.AWS, "") != "*"
      ]
    ]))
    error_message = "No key policy may use Principal \"*\"."
  }

  # Everything that is not the account itself must carry a condition (confused deputy).
  assert {
    condition = alltrue(flatten([
      for k in aws_kms_key.this : [
        for s in jsondecode(k.policy).Statement : can(s.Principal.AWS) || can(s.Condition)
      ]
    ]))
    error_message = "AWS services may only use a key with a condition."
  }
}

run "s3" {
  command = plan

  assert {
    condition = (
      aws_s3_account_public_access_block.this.block_public_acls &&
      aws_s3_account_public_access_block.this.block_public_policy &&
      aws_s3_account_public_access_block.this.ignore_public_acls &&
      aws_s3_account_public_access_block.this.restrict_public_buckets
    )
    error_message = "Block Public Access must be fully on for the account."
  }

  assert {
    condition = (
      aws_s3_bucket.this["logs"].object_lock_enabled &&
      one(one(aws_s3_bucket_object_lock_configuration.logs.rule).default_retention).mode == "COMPLIANCE"
    )
    error_message = "The log bucket needs Object Lock in COMPLIANCE mode."
  }

  assert {
    condition     = alltrue([for v in aws_s3_bucket_versioning.this : v.versioning_configuration[0].status == "Enabled"])
    error_message = "Every bucket needs versioning."
  }

  assert {
    condition = alltrue([
      for c in aws_s3_bucket_server_side_encryption_configuration.kms :
      one(one(c.rule).apply_server_side_encryption_by_default).sse_algorithm == "aws:kms"
    ])
    error_message = "Buckets must use SSE-KMS."
  }

  # The frontend must stay out of Glacier or the site stops working.
  assert {
    condition = alltrue([
      for k, c in aws_s3_bucket_lifecycle_configuration.this :
      contains(flatten([for r in c.rule : [for t in r.transition : t.days if t.storage_class == "GLACIER"]]), 180) == (k != "frontend")
    ])
    error_message = "Every bucket except the frontend moves to Glacier at 180 days."
  }

  assert {
    condition = alltrue(flatten([
      for p in aws_s3_bucket_policy.this : [
        for s in jsondecode(p.policy).Statement : s.Principal != "*" || s.Effect == "Deny"
      ]
    ]))
    error_message = "Principal \"*\" is only acceptable in a Deny."
  }
}

run "network" {
  command = plan

  assert {
    condition     = length(aws_subnet.public) >= 2 && length(aws_subnet.app) >= 2 && length(aws_subnet.data) >= 2
    error_message = "Each tier needs two availability zones."
  }

  assert {
    condition     = aws_route.public_internet.destination_cidr_block == "0.0.0.0/0" && !anytrue([for s in aws_subnet.public : s.map_public_ip_on_launch])
    error_message = "Only the public tier has an Internet route, and no subnet assigns public IPs."
  }

  assert {
    condition = alltrue([
      for k, r in aws_network_acl_rule.tier : r.cidr_block == local.tier_cidrs.app if startswith(k, "data-")
    ])
    error_message = "The data tier may only talk to the app tier."
  }

  assert {
    condition = alltrue([
      for r in concat(
        values(aws_vpc_security_group_ingress_rule.service_from_alb),
        values(aws_vpc_security_group_ingress_rule.endpoints_from_service),
        values(aws_vpc_security_group_ingress_rule.db_from_service),
      ) : r.cidr_ipv4 == null && r.cidr_ipv6 == null
    ])
    error_message = "Only the ALB may accept traffic from an IP range; the rest name a security group."
  }

  # CIS 5.1
  assert {
    condition = alltrue(flatten([
      for r in aws_network_acl_rule.tier : [
        for port in [22, 3389] : port < r.from_port || port > r.to_port
      ] if !r.egress && r.cidr_block == "0.0.0.0/0"
    ]))
    error_message = "No NACL may accept 22 or 3389 from the Internet."
  }

  assert {
    condition     = length(aws_default_security_group.this.ingress) == 0 && length(aws_default_security_group.this.egress) == 0
    error_message = "The default security group must have no rules."
  }

  assert {
    condition     = aws_flow_log.s3.log_destination_type == "s3" && aws_flow_log.cloudwatch.log_destination_type == "cloud-watch-logs"
    error_message = "Flow logs must go to S3 and to CloudWatch."
  }
}

run "rds" {
  command = plan

  assert {
    condition = (
      aws_db_instance.this.multi_az &&
      aws_db_instance.this.storage_encrypted &&
      !aws_db_instance.this.publicly_accessible &&
      aws_db_instance.this.backup_retention_period == 7 &&
      aws_db_instance.this.deletion_protection
    )
    error_message = "RDS must be Multi-AZ, encrypted, private, with 7 days of backups."
  }

  assert {
    condition = alltrue([
      for name in ["rds.force_ssl", "log_connections"] :
      contains([for p in aws_db_parameter_group.this.parameter : p.name if p.value == "1"], name)
    ])
    error_message = "rds.force_ssl and log_connections must be 1."
  }

  assert {
    condition     = aws_db_instance.this.manage_master_user_password && aws_db_instance.this.password == null
    error_message = "RDS must manage the password; it must not go through Terraform."
  }

  assert {
    condition     = one(aws_secretsmanager_secret_rotation.db_master.rotation_rules).automatically_after_days == 30
    error_message = "The credential must rotate every 30 days."
  }
}

run "rejects_a_single_az" {
  command = plan

  variables {
    availability_zones = ["us-east-1a"]
  }

  expect_failures = [var.availability_zones]
}
