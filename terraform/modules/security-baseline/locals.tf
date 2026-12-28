locals {
  arn_iam_root = "arn:aws:iam::${var.account_id}:root"
  cluster_name = "${var.name}-cluster"
  trail_name   = "${var.name}-trail"
  trail_arn    = "arn:aws:cloudtrail:${var.region}:${var.account_id}:trail/${local.trail_name}"

  public_services = { for k, s in var.services : k => s if length(s.path_patterns) > 0 }
  db_services     = { for k, s in var.services : k => s if s.db_access }
  s3_services     = { for k, s in var.services : k => s if s.s3_access }
}
