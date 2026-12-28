FROM node:24.24.0-slim
WORKDIR /srv
COPY server.mjs .
# Corre como root a proposito: necesita el puerto 80 para imitar el IMDS real.
# Es un contenedor desechable del laboratorio, sin datos ni salida a internet.
EXPOSE 80
CMD ["node", "server.mjs"]
