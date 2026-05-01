const app = require('./src/app');
const env = require('./src/config/env');

app.listen(env.port, () => {
  console.log(`
  Nexious PassChain API started
  URL: http://localhost:${env.port}
  Mode: hosted personal accounts
  Zero knowledge: enabled
  `);
});
