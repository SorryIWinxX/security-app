# Insecure on purpose and never deployed. verify.sh scans it to prove that Checkov blocks a security
# group open to the Internet on 22 (CKV_AWS_24) and 3389 (CKV_AWS_25). .checkov.yaml keeps it out of
# the main scan.
resource "aws_security_group" "inline_rules" {
  name        = "fixture-inline"
  description = "SSH and RDP open to the Internet"

  ingress {
    description = "SSH"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "RDP"
    from_port   = 3389
    to_port     = 3389
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# The module uses this resource type, so the fixture covers it too.
resource "aws_vpc_security_group_ingress_rule" "ssh" {
  security_group_id = aws_security_group.inline_rules.id
  description       = "SSH"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 22
  to_port           = 22
}

resource "aws_vpc_security_group_ingress_rule" "rdp" {
  security_group_id = aws_security_group.inline_rules.id
  description       = "RDP"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 3389
  to_port           = 3389
}
