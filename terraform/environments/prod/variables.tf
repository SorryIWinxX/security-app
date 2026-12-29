variable "offline" {
  description = "Plan without an AWS account. Never use it to apply."
  type        = bool
  default     = false
}

variable "account_id" {
  description = "AWS account ID."
  type        = string
}

variable "region" {
  description = "Home region."
  type        = string
  default     = "us-east-1"
}

variable "alb_certificate_arn" {
  description = "ACM certificate for the ALB, in the home region."
  type        = string
}

variable "frontend_certificate_arn" {
  description = "ACM certificate for CloudFront, in us-east-1."
  type        = string
}
