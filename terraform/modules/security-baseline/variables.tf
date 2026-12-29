variable "name" {
  description = "Prefix for resource names. S3 bucket names also carry the account ID."
  type        = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,20}$", var.name))
    error_message = "Use 3-21 lowercase letters, digits or hyphens, starting with a letter."
  }
}

variable "account_id" {
  description = "AWS account ID. A variable instead of a data source so that plan needs no AWS call."
  type        = string

  validation {
    condition     = can(regex("^[0-9]{12}$", var.account_id))
    error_message = "The account ID has 12 digits."
  }
}

variable "region" {
  description = "Home region. Must match the provider region."
  type        = string
}

variable "availability_zones" {
  description = "Availability zones for the three network tiers."
  type        = list(string)

  validation {
    condition     = length(distinct(var.availability_zones)) >= 2 && length(var.availability_zones) <= 16
    error_message = "At least two different availability zones are required."
  }
}

variable "security_regions" {
  description = "Regions with GuardDuty, AWS Config recording, IAM Access Analyzer and default EBS encryption. The default is the 17 regions enabled by default in an account; add opt-in regions once enabled."
  type        = set(string)
  default = [
    "ap-northeast-1", "ap-northeast-2", "ap-northeast-3", "ap-south-1", "ap-southeast-1", "ap-southeast-2",
    "ca-central-1", "eu-central-1", "eu-north-1", "eu-west-1", "eu-west-2", "eu-west-3",
    "sa-east-1", "us-east-1", "us-east-2", "us-west-1", "us-west-2",
  ]

  validation {
    condition     = contains(var.security_regions, var.region)
    error_message = "security_regions must include the home region."
  }
}

variable "vpc_cidr" {
  description = "VPC range. Each tier takes a /20 of a /16."
  type        = string
  default     = "10.20.0.0/16"
}

variable "alb_certificate_arn" {
  description = "ACM certificate for the ALB, in the home region."
  type        = string
}

variable "frontend_certificate_arn" {
  description = "ACM certificate for CloudFront, in us-east-1."
  type        = string
}

variable "frontend_domain" {
  description = "Public host name of the static frontend."
  type        = string
}

variable "services" {
  description = "ECS services. Each one gets its own roles, security group, repository and log group. Services with path_patterns are published through the ALB and must serve TLS on their port."
  type = map(object({
    image_tag     = string
    cpu           = optional(number, 256)
    memory        = optional(number, 512)
    desired_count = optional(number, 2)
    port          = optional(number, 8443)
    path_patterns = optional(list(string), [])
    db_access     = optional(bool, false)
    s3_access     = optional(bool, false)
  }))
}

variable "db_instance_class" {
  description = "RDS instance class."
  type        = string
  default     = "db.t4g.medium"
}

variable "log_lock_days" {
  description = "Object Lock retention in COMPLIANCE mode. Nobody, not even root, can shorten it or delete the objects before it ends."
  type        = number
  default     = 365
}

variable "log_retention_days" {
  description = "Retention of CloudWatch log groups."
  type        = number
  default     = 365
}

variable "alert_email" {
  description = "Address subscribed to the alert topic. The owner must confirm the subscription. Null creates no subscription."
  type        = string
  default     = null
}

variable "auth_path" {
  description = "Lowercase path prefix of the authentication endpoint, used by the WAF rate limit."
  type        = string
  default     = "/api/auth/"
}

variable "upload_path" {
  description = "Lowercase path prefix that may receive bodies over the 8 KB inspected by the WAF."
  type        = string
  default     = "/api/files/"
}

variable "allowed_countries" {
  description = "ISO 3166 country codes allowed by the WAF."
  type        = list(string)
  default     = ["CO", "PE", "US"]
}

variable "geo_exception_cidrs" {
  description = "IPv4 ranges exempt from the country rule only; every other WAF rule still applies to them. See docs/terraform/waf.md."
  type        = list(string)
  default     = []

  validation {
    condition     = alltrue([for c in var.geo_exception_cidrs : can(cidrhost(c, 0)) && tonumber(split("/", c)[1]) >= 24])
    error_message = "Exceptions must be IPv4 ranges of /24 or smaller."
  }
}
