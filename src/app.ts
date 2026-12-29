/* eslint-disable no-console */
import express, { Application } from 'express';
import cors from 'cors';
import router from './app/routes';
import { globalErrorHandler } from './app/middlewares/globalErrorHandler';
import notFoundErrorHandler from './app/middlewares/notFoundErrorHandler';
import { ensureUploadDirs } from './app/utils/ensureUploadDirs';

const app: Application = express();

app.use(express.json());
app.use(cors());

app.use(express.static('public'));

// Middleware to handle CORS
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header(
    'Access-Control-Allow-Headers',
    'Origin, X-Requested-With, Content-Type, Accept',
  );
  next();
});

// Middleware to log requests
app.use((req, res, next) => {
  if (!req.url.startsWith('/api/v1/presence/')) console.log(`${req.method} ${req.url}`);
  next();
});

// Home route
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to the STMP API',
  });
});

// Importing routes
app.use('/api/v1', router);

// Error handling middleware
app.use(globalErrorHandler);

// 404 Not Found middleware
app.use(notFoundErrorHandler);

ensureUploadDirs();

// Running the server
const port = Number(process.env.PORT) || 5000;

app.listen(port, async () => {
  try {
  } catch (error) {
    console.error('Seed process failed:', error);
  }
  console.log(`Server is running on port ${port}`);
});
