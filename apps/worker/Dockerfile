FROM node:22-bookworm-slim
WORKDIR /app
RUN npm install --global pnpm@10.11.0
COPY . .
# Switch to a committed, frozen lockfile after a real dependency install succeeds.
RUN pnpm install --filter @studymate/worker... --prod --no-frozen-lockfile
USER node
CMD ["pnpm", "--filter", "@studymate/worker", "start"]
