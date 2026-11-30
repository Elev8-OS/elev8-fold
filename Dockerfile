# Elev8 Fold website (web/). Only the finished editions and the site code go into the image:
# never reader.md, the graph, the archive or the run logs (see .dockerignore).
FROM node:22-alpine
WORKDIR /app
COPY web/ web/
COPY issues/ issues/
COPY sources.json theses.json ./
RUN node web/build.js
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "web/server.js"]
