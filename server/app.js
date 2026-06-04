const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const morgan = require('morgan');
const cors = require('cors');
const http = require('http');
require('dotenv').config();

const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

const corsOptions = {
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
  methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
  credentials: true,
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}
app.use(express.static(path.join(__dirname, 'uploads')));

// Routes
const users = require('./routes/users');
const auth = require('./routes/auth');
const common = require('./routes/common');
const property = require('./routes/property');
const email = require('./routes/email');

app.get('/', (req, res) => {
  res.status(200).send('Success');
});

app.use('/api/user', users);
app.use('/api/auth', auth);
app.use('/api/common', common);
app.use('/api/property', property);
app.use('/api/email', email);

app.use(notFound);
app.use(errorHandler);

// Only start the server when run directly — not when required by tests.
if (require.main === module) {
  const PORT = process.env.PORT || 5001;
  const DB_URL = process.env.MONGO_URI;

  const start = async () => {
    if (DB_URL) {
      try {
        await mongoose.connect(DB_URL);
        console.log('MongoDB connected');
      } catch (err) {
        console.error('MongoDB connection error:', err.message);
      }
    }

    const server = http.createServer(app);
    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  };

  start();
}

module.exports = app;
