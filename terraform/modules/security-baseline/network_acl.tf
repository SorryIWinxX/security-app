# NACLs are stateless, so replies need their own rule on the ephemeral ports.
# The data tier only talks to the app tier. Everything not listed is denied by default.
locals {
  nacl_rules = {
    public = {
      ingress = [
        { cidr = "0.0.0.0/0", from = 443, to = 443 },
        { cidr = "0.0.0.0/0", from = 80, to = 80 },
        { cidr = local.tier_cidrs.app, from = 1024, to = 65535 },
      ]
      egress = [
        { cidr = "0.0.0.0/0", from = 1024, to = 65535 },
      ]
    }
    app = {
      # Replies from the S3 gateway endpoint come from public ranges and a NACL cannot name a prefix list.
      # 3389 is left out (CIS 5.1); the security groups decide what can really open a connection.
      ingress = [
        { cidr = local.tier_cidrs.app, from = 443, to = 443 },
        { cidr = "0.0.0.0/0", from = 1024, to = 3388 },
        { cidr = "0.0.0.0/0", from = 3390, to = 65535 },
      ]
      egress = [
        { cidr = "0.0.0.0/0", from = 443, to = 443 },
        { cidr = local.tier_cidrs.data, from = 5432, to = 5432 },
        { cidr = local.tier_cidrs.public, from = 1024, to = 65535 },
        { cidr = local.tier_cidrs.app, from = 1024, to = 65535 },
      ]
    }
    data = {
      ingress = [{ cidr = local.tier_cidrs.app, from = 5432, to = 5432 }]
      egress  = [{ cidr = local.tier_cidrs.app, from = 1024, to = 65535 }]
    }
  }

  nacl_subnets = {
    public = [for s in aws_subnet.public : s.id]
    app    = [for s in aws_subnet.app : s.id]
    data   = [for s in aws_subnet.data : s.id]
  }

  nacl_rules_flat = merge([
    for tier, directions in local.nacl_rules : merge([
      for direction, rules in directions : {
        for i, rule in rules : "${tier}-${direction}-${i}" => merge(rule, {
          tier   = tier
          egress = direction == "egress"
          number = 100 + 10 * i
        })
      }
    ]...)
  ]...)
}

resource "aws_network_acl" "tier" {
  # checkov:skip=CKV2_AWS_1: subnet_ids attaches each NACL to its subnets; Checkov does not follow the list through the local | 2026-12-29 | SorryIWinxX

  for_each = local.nacl_rules

  vpc_id     = aws_vpc.this.id
  subnet_ids = local.nacl_subnets[each.key]

  tags = { Name = "${var.name}-${each.key}" }
}

resource "aws_network_acl_rule" "tier" {
  for_each = local.nacl_rules_flat

  network_acl_id = aws_network_acl.tier[each.value.tier].id
  egress         = each.value.egress
  rule_number    = each.value.number
  rule_action    = "allow"
  protocol       = "tcp"
  cidr_block     = each.value.cidr
  from_port      = each.value.from
  to_port        = each.value.to
}
