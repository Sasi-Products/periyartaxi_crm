const productionDefault = 'https://periyarapi.uzhavarmann.com/api';
const developmentDefault = 'http://localhost:8080/api';
const localSuffixes = new Set(['local', 'localhost', 'internal', 'test', 'invalid', 'example', 'lan', 'home']);
const publicDnsName = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export function apiEndpoint(configured, production) {
  const endpoint = new URL(configured?.trim() || (production ? productionDefault : developmentDefault));
  if (!['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password ||
      endpoint.search || endpoint.hash || (production && (
        endpoint.protocol !== 'https:' || !publicDnsName.test(endpoint.hostname) ||
        localSuffixes.has(endpoint.hostname.split('.').at(-1))
      ))) {
    throw new Error('VITE_API_URL must use an approved HTTPS endpoint in a production build.');
  }
  return endpoint.href.replace(/\/+$/, '');
}
