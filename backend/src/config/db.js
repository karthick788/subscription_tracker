'use strict';

const mongoose = require('mongoose');
const logger = require('../utils/logger');

/**
 * Connects to MongoDB with retry logic.
 * - Validates MONGO_URI presence before attempting connection.
 * - Retries up to 3 times with 5-second delays between attempts.
 * - Exits the process if all retries are exhausted or if MONGO_URI is absent.
 */
const connectDB = async () => {
  const MONGO_URI = process.env.MONGO_URI;

  if (!MONGO_URI) {
    logger.error('MONGO_URI is required');
    process.exit(1);
  }

  const MAX_RETRIES = 3;
  const RETRY_DELAY_MS = 5000;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      await mongoose.connect(MONGO_URI, {
        minPoolSize: 5,
        maxPoolSize: 10,
      });
      logger.info('MongoDB connected');
      return;
    } catch (err) {
      if (attempt === MAX_RETRIES) {
        logger.error(`DB connection failed after ${MAX_RETRIES} attempts: ${err.message}`);
        process.exit(1);
      }
      logger.warn(
        `MongoDB connection attempt ${attempt}/${MAX_RETRIES} failed: ${err.message}. Retrying in ${RETRY_DELAY_MS / 1000}s...`
      );
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
};

module.exports = connectDB;
