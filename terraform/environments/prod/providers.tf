# With offline = true the provider does not call AWS, so plan works with dummy credentials.
# With offline = false (the default) it refuses to work in an account other than account_id.
provider "aws" {
  region = var.region

  skip_credentials_validation = var.offline
  skip_metadata_api_check     = var.offline
  skip_requesting_account_id  = var.offline
  allowed_account_ids         = var.offline ? null : [var.account_id]

  default_tags {
    tags = {
      Project     = "fleetsec"
      Environment = "prod"
      ManagedBy   = "terraform"
    }
  }
}
