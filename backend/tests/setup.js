'use strict';

/**
 * Jest global setup — starts mongodb-memory-server and sets MONGO_URI
 * in the environment so all test suites share the same in-memory instance.
 */
const { MongoMemoryServer } = require('mongodb-memory-server');

module.exports = async () => {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();

  // Expose the URI and the server instance via process.env so the app
  // and teardown can access them across worker boundaries.
  process.env.MONGO_URI = uri;
  process.env.JWT_SECRET = 'test-jwt-secret-for-checkpoint';
  process.env.TOKEN_EXPIRY = '7d';
  process.env.EMAIL_HOST = 'smtp.example.com';
  process.env.EMAIL_PORT = '587';
  process.env.EMAIL_USER = 'test@example.com';
  process.env.EMAIL_PASS = 'testpassword';
  process.env.NODE_ENV = 'test';
  process.env.LOG_LEVEL = 'error'; // suppress logs during tests

  // Store the instance URI so teardown can stop it
  global.__MONGO_URI__ = uri;
  global.__MONGOD__ = mongod;
};
