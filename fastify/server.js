import Fastify from 'fastify';
const port = Number(process.env.PORT ?? 5555);
const app = Fastify({ logger: false });
app.get('/', async () => ({ framework: 'Fastify', version: '5.12.8', message: 'hello' }));
await app.listen({ host: '127.0.0.1', port });
console.log(`Fastify on ${port}`);
