output "alb_dns_name" {
  description = "Target of the API's DNS record."
  value       = module.security_baseline.alb_dns_name
}

output "cloudfront_domain_name" {
  description = "Target of the frontend's DNS record."
  value       = module.security_baseline.cloudfront_domain_name
}
