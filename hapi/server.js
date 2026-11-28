import hapi from 'hapi';
const port = Number(process.env.PORT ?? 5552);
const server = hapi.server({ host: '127.0.0.1', port });
server.route({ method: 'GET', path: '/', handler: () => ({ framework: 'hapi', version: '18.1.0', message: 'hello' }) });
await server.start();
console.log(`hapi on ${port}`);
