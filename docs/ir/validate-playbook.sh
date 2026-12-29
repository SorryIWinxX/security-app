#!/usr/bin/env bash
# Comprueba la sintaxis de los comandos de AWS CLI del playbook sin llegar a AWS.
# Corre en un contenedor sin red, sin ~/.aws y con credenciales falsas. Un comando válido
# pasa el analizador y los parámetros, y falla al conectar. Uno inválido termina con código 252.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
image=amazon/aws-cli:2.44.9

docker run --rm --network none -v "$here:/ir:ro" --entrypoint bash "$image" -c '
set -uo pipefail
export HOME=/tmp AWS_ACCESS_KEY_ID=placeholder AWS_SECRET_ACCESS_KEY=placeholder
export AWS_EC2_METADATA_DISABLED=true AWS_MAX_ATTEMPTS=1 AWS_PAGER=""
aws --version
awk "/^\`\`\`bash\$/{on=1;next} /^\`\`\`\$/{on=0} on" /ir/playbook.md |
  sed "s/EXAMPLE_START_UTC/2000-01-01T00:00:00Z/" > /tmp/blocks.sh    # la CLI exige una fecha real
bash -n /tmp/blocks.sh || exit 1
: > /tmp/results

aws() {
  local args=() skip=0 arg err code
  for arg in "$@"; do    # los perfiles de ejemplo no existen
    if ((skip)); then skip=0; continue; fi
    if [[ "$arg" == --profile ]]; then skip=1; continue; fi
    args+=("$arg")
  done
  err="$(env -u AWS_PROFILE AWS_REGION=us-east-1 aws "${args[@]}" 2>&1 >/dev/null)"; code=$?
  if ((code == 252)); then
    printf "INVALIDO %s\n%s\n" "${args[*]:0:2}" "$err" >> /tmp/results
  elif [[ "$err" == *"Could not connect"* || "$err" == *"SYS_CALL_FAILURE"* ]]; then
    printf "valido   %s\n" "${args[*]:0:2}" >> /tmp/results
  else
    printf "REVISAR  %s (codigo %s)\n%s\n" "${args[*]:0:2}" "$code" "$err" >> /tmp/results
  fi
  echo "example-id-0123456789"    # valor para los comandos que siguen
}
export -f aws
# Control: un comando mal escrito tiene que salir como INVALIDO.
aws iam attach-user-policy --user-name example >/dev/null
grep -q "^INVALIDO iam attach-user-policy" /tmp/results || { echo "El control negativo no funciona"; exit 1; }
: > /tmp/results

source /tmp/blocks.sh >/dev/null 2>&1 <<< "placeholder"
grep -E "^(valido|INVALIDO|REVISAR)" /tmp/results | sort | uniq -c
grep -vE "^valido" /tmp/results
expected=$(grep -oE "(^|[^a-z-])aws (iam|ec2|ecs|s3|s3api|sts|cloudtrail|guardduty|autoscaling|route53resolver|events|kms) [a-z0-9-]+" /tmp/blocks.sh | sed -E "s/.*aws //" | sort -u)
seen=$(sed -nE "s/^valido +//p" /tmp/results | sort -u)
echo "Subcomandos distintos en el playbook: $(wc -l <<< "$expected"), validados: $(wc -l <<< "$seen")"
[[ "$expected" == "$seen" ]] && ! grep -qE "^(INVALIDO|REVISAR)" /tmp/results
'
