import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { apiRouter } from './routes/index.js';
import { env } from './utils/env.js';

const app = express();

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
    exposedHeaders: ['X-Session-Id'],
  })
);
app.use(express.json({ limit: '1mb' }));

app.use('/api', apiRouter);
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(env.PORT, () => {
  console.log(
    `[RAIHANEX NetOps Server] berjalan di http://localhost:${env.PORT} (mode: ${env.NETWORK_MODE})`
  );
});
