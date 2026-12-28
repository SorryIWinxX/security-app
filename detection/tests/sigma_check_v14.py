"""Ejecuta "sigma check" con los datos de ATT&CK v14.1 incluidos en la imagen."""
import sys

from sigma.cli.main import main
from sigma.data import mitre_attack

mitre_attack.set_url("/opt/attack-14.1.json")
print("ATT&CK", mitre_attack.mitre_attack_version)
sys.argv = ["sigma", "check", "--fail-on-issues", *sys.argv[1:]]
main()
