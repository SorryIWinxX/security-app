module "security_baseline" {
  source = "../../modules/security-baseline"

  name               = "fleetsec-prod"
  account_id         = var.account_id
  region             = var.region
  availability_zones = ["${var.region}a", "${var.region}b"]

  alb_certificate_arn      = var.alb_certificate_arn
  frontend_certificate_arn = var.frontend_certificate_arn
  frontend_domain          = "app.fleetsec.example"
  alert_email              = "security@fleetsec.example"

  services = {
    api = {
      image_tag     = "1.0.0"
      path_patterns = ["/api/*"]
      db_access     = true
      s3_access     = true
    }

    # Internal: no ALB route and no access to the database.
    reports = {
      image_tag     = "1.0.0"
      desired_count = 1
      s3_access     = true
    }
  }
}
