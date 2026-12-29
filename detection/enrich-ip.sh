#!/usr/bin/env bash
# Enriquece una IPv4 pública consultando solo servicios de terceros. Nunca contacta la IP.
#
# Uso: detection/enrich-ip.sh <ipv4> [directorio_de_salida]
#
# Claves opcionales, solo por variable de entorno:
#   VT_API_KEY  ABUSEIPDB_API_KEY  SHODAN_API_KEY  OTX_API_KEY
# Sin clave, la fuente queda como PENDING. Las claves viajan por la entrada estándar de curl:
# no se imprimen, no se guardan y no aparecen en la lista de procesos.
set -euo pipefail
set +x
umask 077

usage() { sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; }

ip="${1:-}"
if [[ -z "$ip" || "$ip" == "-h" || "$ip" == "--help" ]]; then usage; exit 2; fi

for tool in curl jq; do
  command -v "$tool" >/dev/null || { echo "Falta $tool" >&2; exit 2; }
done

if ! [[ "$ip" =~ ^([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})$ ]]; then
  echo "No es una IPv4: $ip" >&2; exit 2
fi
a=$((10#${BASH_REMATCH[1]})) b=$((10#${BASH_REMATCH[2]}))
c=$((10#${BASH_REMATCH[3]})) d=$((10#${BASH_REMATCH[4]}))
if ((a > 255 || b > 255 || c > 255 || d > 255)); then echo "No es una IPv4: $ip" >&2; exit 2; fi
ip="$a.$b.$c.$d"

# Una dirección interna no significa nada fuera y revelaría la topología.
if ((a == 0 || a == 10 || a == 127 || a >= 224 || (a == 100 && b >= 64 && b <= 127) || \
     (a == 169 && b == 254) || (a == 172 && b >= 16 && b <= 31) || (a == 192 && b == 168))); then
  echo "$ip es privada o reservada: no se envía a servicios externos." >&2; exit 3
fi

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
out="${2:-enrichment-$ip-$stamp}"
mkdir -p "$out"
index="$out/index.tsv"
printf 'fuente\testado\thttp\tfecha_utc\turl\tarchivo\n' > "$index"

record() { printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$4" "$5" >> "$index"
           printf '%-26s %-8s %s\n' "$1" "$2" "$3"; }

# fetch <url> <archivo> [línea de configuración de curl con la credencial]
fetch() {
  local code
  code="$(printf '%s\n' "${3:-}" | curl --silent --location --max-time 60 --user-agent 'curl' \
    --config - --output "$2" --write-out '%{http_code}' "$1" 2>/dev/null)" || true
  echo "${code:-000}"
}

json_source() { # nombre url archivo [config]
  local code; code="$(fetch "$2" "$out/$3" "${4:-}")"
  if [[ "$code" == 200 ]] && jq empty "$out/$3" 2>/dev/null; then record "$1" OK "$code" "$2" "$3"
  else record "$1" ERROR "$code" "$2" "$3"; fi
}

# De una lista grande solo se guarda si la IP está, la línea y el hash del archivo consultado.
list_source() { # nombre url archivo
  local tmp code hash total hits
  tmp="$(mktemp)"; code="$(fetch "$2" "$tmp")"
  if [[ "$code" != 200 || ! -s "$tmp" ]]; then record "$1" ERROR "$code" "$2" -; rm -f "$tmp"; return; fi
  hash="$(shasum -a 256 "$tmp" | cut -d' ' -f1)"
  total="$(grep -c -v -E '^[[:space:]]*(#|$)' "$tmp" || true)"
  hits="$(grep -n -E "(^|[^0-9.])${ip//./\\.}([^0-9.]|\$)" "$tmp" || true)"
  jq -n --arg url "$2" --arg sha256 "$hash" --argjson lineas "${total:-0}" --arg hits "$hits" \
    '{url:$url, sha256:$sha256, lineas:$lineas, presente:($hits != ""),
      coincidencias:($hits | split("\n") | map(select(. != "")))}' > "$out/$3"
  rm -f "$tmp"
  if [[ -n "$hits" ]]; then record "$1" PRESENTE "$code" "$2" "$3"; else record "$1" AUSENTE "$code" "$2" "$3"; fi
}

valid_key() { # nombre_de_variable; nunca muestra el valor
  local value="${!1:-}"
  if [[ -z "$value" ]]; then return 1; fi
  if ! [[ "$value" =~ ^[A-Za-z0-9_-]+$ ]]; then echo "$1 tiene un formato inesperado: se omite." >&2; return 1; fi
}

ripe="https://stat.ripe.net/data"
json_source "RIPEstat red"         "$ripe/prefix-overview/data.json?resource=$ip"  ripestat-prefix-overview.json
json_source "RIPEstat whois"       "$ripe/whois/data.json?resource=$ip"            ripestat-whois.json
json_source "RIPEstat DNS inverso" "$ripe/reverse-dns-ip/data.json?resource=$ip"   ripestat-reverse-dns.json
json_source "RIPEstat geo MaxMind" "$ripe/maxmind-geo-lite/data.json?resource=$ip" ripestat-geo.json
json_source "RIPEstat abuse"       "$ripe/abuse-contact-finder/data.json?resource=$ip" ripestat-abuse.json
json_source "Shodan InternetDB"    "https://internetdb.shodan.io/$ip"              shodan-internetdb.json

# La búsqueda de Onionoo es por prefijo: 1.2.3.4 también trae 1.2.3.40. Se filtra la IP exacta.
onionoo="https://onionoo.torproject.org/details?search=$ip"
raw="$(mktemp)"; code="$(fetch "$onionoo" "$raw")"
if [[ "$code" == 200 ]] && jq --arg ip "$ip" '{version, relays_published, consulta: $ip,
     relays: [.relays[] | select(any(.or_addresses[]; startswith($ip + ":")) or ((.exit_addresses // []) | index($ip)))
              | del(.effective_family, .alleged_family, .indirect_family)]}' "$raw" > "$out/tor-onionoo.json" 2>/dev/null
then record "Tor Onionoo" OK "$code" "$onionoo" tor-onionoo.json
else record "Tor Onionoo" ERROR "$code" "$onionoo" -; fi
rm -f "$raw"

list_source "Tor lista de salidas" "https://check.torproject.org/torbulkexitlist"               tor-exit-list.json
# Feeds de IP que MISP trae en su lista predeterminada (feed-metadata/defaults.json).
list_source "MISP: ET compromised" "https://rules.emergingthreats.net/blockrules/compromised-ips.txt" misp-emerging-threats.json
list_source "MISP: Feodo"          "https://feodotracker.abuse.ch/downloads/ipblocklist.csv"    misp-feodo.json
list_source "MISP: ci-badguys"     "https://cinsscore.com/list/ci-badguys.txt"                  misp-ci-badguys.json
list_source "MISP: blocklist.de"   "https://lists.blocklist.de/lists/all.txt"                   misp-blocklist-de.json
list_source "MISP: GreenSnow"      "https://blocklist.greensnow.co/greensnow.txt"               misp-greensnow.json
list_source "MISP: IPsum nivel 1"  "https://raw.githubusercontent.com/stamparm/ipsum/master/levels/1.txt" misp-ipsum-1.json
list_source "MISP: IPsum nivel 3"  "https://raw.githubusercontent.com/stamparm/ipsum/master/levels/3.txt" misp-ipsum-3.json

# OTX responde sin clave; con ella sube el límite de consultas.
otx="https://otx.alienvault.com/api/v1/indicators/IPv4/$ip/general"
if valid_key OTX_API_KEY; then json_source "OTX (con clave)" "$otx" otx-general.json "header = \"X-OTX-API-KEY: $OTX_API_KEY\""
else json_source "OTX (sin clave)" "$otx" otx-general.json; fi

vt="https://www.virustotal.com/api/v3/ip_addresses/$ip"
if valid_key VT_API_KEY; then json_source "VirusTotal" "$vt" virustotal.json "header = \"x-apikey: $VT_API_KEY\""
else record "VirusTotal" PENDING - "$vt" "falta VT_API_KEY"; fi

abuse="https://api.abuseipdb.com/api/v2/check?ipAddress=$ip&maxAgeInDays=90"
if valid_key ABUSEIPDB_API_KEY; then json_source "AbuseIPDB" "$abuse" abuseipdb.json "header = \"Key: $ABUSEIPDB_API_KEY\""
else record "AbuseIPDB" PENDING - "$abuse" "falta ABUSEIPDB_API_KEY"; fi

# Shodan solo acepta la clave en la URL: se añade como dato GET desde la entrada estándar.
shodan="https://api.shodan.io/shodan/host/$ip"
if valid_key SHODAN_API_KEY; then json_source "Shodan" "$shodan" shodan-host.json $'get\n'"data = \"key=$SHODAN_API_KEY\""
else record "Shodan" PENDING - "$shodan" "falta SHODAN_API_KEY"; fi

echo "Resultados: $out"
