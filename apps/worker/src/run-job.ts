import { z } from 'zod';
import { processMaterial } from './processor';
const [id, token] = z.tuple([z.string().uuid(), z.string().uuid()]).parse(process.argv.slice(2));
const shutdown = new AbortController();
process.on('SIGTERM', () => shutdown.abort());
await processMaterial(id, token, shutdown.signal);
