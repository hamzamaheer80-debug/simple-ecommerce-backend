const mongoose = require('mongoose');

let connectionPromise;

module.exports = async function connectDB() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is missing in .env');
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(process.env.MONGO_URI);
  }

  try {
    await connectionPromise;
    console.log('MongoDB connected');
    return mongoose.connection;
  } finally {
    connectionPromise = null;
  }
};
