FROM node:18-alpine

WORKDIR /app

RUN apk add --no-cache python3 make g++ curl

COPY package*.json ./
RUN npm install

COPY . .

RUN npm run compile

CMD ["sh", "./docker/entrypoint.sh"]
