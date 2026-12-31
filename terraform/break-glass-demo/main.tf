# Insecure on purpose: it makes the `iac` stage fail, to prove that a break-glass without approvals
# is rejected. It is never deployed and this branch must not be merged.
resource "aws_security_group" "ssh_open_to_the_world" {
  name        = "break-glass-demo"
  description = "Break-glass demo, never deployed"
  vpc_id      = "vpc-00000000000000000"

  ingress {
    description = "SSH from anywhere"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
}
