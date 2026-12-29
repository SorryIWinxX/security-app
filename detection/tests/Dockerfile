FROM python:3.12-slim
RUN pip install --no-cache-dir \
    sigma-cli==4.2.0 pySigma==2.5.0 pySigma-backend-sqlite==2.4.0 pysigma-backend-splunk==3.3.0
# "sigma check" valida las etiquetas con la última versión de ATT&CK. El ejercicio pide la v14.
ADD --checksum=sha256:13af7514ad1bcb59deba6b6b46571168544bbe674eb52f41361916bb1cd9c3d6 --chmod=644 \
    https://raw.githubusercontent.com/mitre-attack/attack-stix-data/master/enterprise-attack/enterprise-attack-14.1.json \
    /opt/attack-14.1.json
USER nobody
ENV HOME=/tmp PYTHONDONTWRITEBYTECODE=1
