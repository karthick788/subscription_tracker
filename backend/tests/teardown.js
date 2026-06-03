'use strict';

/**
 * Jest global teardown — stops the mongodb-memory-server instance.
 */
module.exports = async () => {
  if (global.__MONGOD__) {
    await global.__MONGOD__.stop();
  }
};
