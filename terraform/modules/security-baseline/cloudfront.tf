# CloudFront serves only the static frontend. The API goes straight to the ALB, so both web ACLs see the
# real client IP; behind CloudFront, the ALB would see CloudFront's addresses and would limit those.
resource "aws_cloudfront_origin_access_control" "frontend" {
  name                              = "${var.name}-frontend"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_distribution" "frontend" {
  # checkov:skip=CKV_AWS_86: CloudFront legacy access logs need bucket ACLs, which this module disables; the WAF logs record every request | 2026-12-28 | SorryIWinxX
  # checkov:skip=CKV_AWS_310: single static origin in S3; a second origin only makes sense with a multi-region recovery plan | 2026-12-28 | SorryIWinxX
  # checkov:skip=CKV_AWS_374: the WAF geo-restriction rule applies the country limit and allows audited exceptions | 2026-12-28 | SorryIWinxX
  # checkov:skip=CKV2_AWS_32: it uses the AWS managed SecurityHeadersPolicy; Checkov does not recognize the fixed id | 2026-12-29 | SorryIWinxX
  # checkov:skip=CKV2_AWS_47: its web ACL has AWSManagedRulesKnownBadInputsRuleSet, which has the Log4j rules; Checkov does not follow the for_each | 2026-12-29 | SorryIWinxX

  enabled             = true
  comment             = "${var.name} static frontend"
  aliases             = [var.frontend_domain]
  default_root_object = "index.html"
  http_version        = "http2and3"
  web_acl_id          = aws_wafv2_web_acl.this["cloudfront"].arn

  origin {
    origin_id                = "frontend"
    domain_name              = aws_s3_bucket.this["frontend"].bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.frontend.id
  }

  default_cache_behavior {
    target_origin_id       = "frontend"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true

    # IDs of AWS managed policies, the same in every account.
    cache_policy_id            = "658327ea-f89d-4fab-a63d-7e88639e58f6" # CachingOptimized
    response_headers_policy_id = "67f7725c-6f97-4210-82d7-5512b31e9d03" # SecurityHeadersPolicy
  }

  # The WAF applies the country rule, because it allows exceptions and this block does not.
  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = var.frontend_certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}
