ARG PARENT_VERSION=3.2.12-node24.23.0
ARG PORT=3000
ARG PORT_DEBUG=9229

FROM defradigital/node-development:${PARENT_VERSION} AS development
ARG PARENT_VERSION
LABEL uk.gov.defra.ffc.parent-image=defradigital/node-development:${PARENT_VERSION}

ENV TZ="Europe/London"

ARG PORT
ARG PORT_DEBUG
ENV PORT=${PORT}
# Inspector binds to all interfaces inside the container only; compose publishes it on 127.0.0.1
ENV NODE_INSPECT_HOST=0.0.0.0
EXPOSE ${PORT} ${PORT_DEBUG}

COPY --chown=node:node --chmod=755 package*.json .npmrc ./
RUN npm ci --ignore-scripts
RUN npm run security-audit
COPY --chown=node:node --chmod=755 . .
COPY --chmod=444 .git-has[h] ./
RUN npm run build:frontend

CMD [ "npm", "run", "docker:dev" ]

FROM defradigital/node:${PARENT_VERSION} AS production
ARG PARENT_VERSION
LABEL uk.gov.defra.ffc.parent-image=defradigital/node:${PARENT_VERSION}

ENV TZ="Europe/London"

# Add curl to template.
# CDP PLATFORM HEALTHCHECK REQUIREMENT
USER root
RUN apk add --no-cache curl
USER node

COPY --from=development /home/node/package*.json /home/node/.npmrc ./
COPY --from=development /home/node/src ./src/
COPY --from=development /home/node/.public/ ./.public/
COPY --from=development --chmod=444 /home/node/.git-has[h] ./

RUN npm ci --omit=dev --ignore-scripts

ARG PORT
ENV PORT=${PORT}
EXPOSE ${PORT}

CMD [ "node", "src" ]
