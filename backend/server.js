import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import router from './routes/router.js';
import DBConnection from './database.js';
import cookieParser from "cookie-parser";

dotenv.config();

const port = process.env.PORT || 5000;
const app = express();
app.use(cookieParser());

const allowedOrigins = (process.env.FRONTEND_IP || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'online-judge-backend' });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

DBConnection().catch((err) => {
  console.error('Failed to connect to MongoDB:', err.message);
  process.exit(1);
});
app.use("/api", router);

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
