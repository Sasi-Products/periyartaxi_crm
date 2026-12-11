import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apiEndpoint} from '../src/lib/apiEndpoint.js';

test('production CRM uses an HTTPS API and rejects local and insecure URLs', () => {
  assert.match(apiEndpoint('', true), /^https:\/\//);
  for (const value of ['http://api.periyartaxi.com/api', 'https://localhost/api',
    'https://10.0.2.2/api', 'https://192.168.1.15/api', 'https://host.internal/api',
    'https://user@api.periyartaxi.com/api', 'https://api.periyartaxi.com/api?debug=1']) {
    assert.throws(() => apiEndpoint(value, true));
  }
  assert.equal(apiEndpoint('http://localhost:8080/api/', false), 'http://localhost:8080/api');
});
