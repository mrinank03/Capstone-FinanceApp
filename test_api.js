const http = require('http');

const options = {
  hostname: 'localhost',
  port: 3001,
  path: '/api/bank/account',
  method: 'GET',
  headers: {
    'Cookie': 'auth_token=test' // Wait, I need a real auth token to hit the endpoint.
  }
};
