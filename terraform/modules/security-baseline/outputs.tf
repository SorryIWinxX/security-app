output "alb_dns_name" {
  description = "Target of the API's DNS record."
  value       = aws_lb.this.dns_name
}

output "cloudfront_domain_name" {
  description = "Target of the frontend's DNS record."
  value       = aws_cloudfront_distribution.frontend.domain_name
}

output "ecr_repository_urls" {
  description = "Repository of each service."
  value       = { for k, r in aws_ecr_repository.service : k => r.repository_url }
}

output "db_secret_arn" {
  description = "ARN of the RDS credential. The value is never in the state."
  value       = aws_db_instance.this.master_user_secret[0].secret_arn
}

output "security_alerts_topic_arn" {
  description = "Topic that receives the CloudTrail alarms and the GuardDuty findings."
  value       = aws_sns_topic.alerts.arn
}
