import restify from 'restify';
const port = Number(process.env.PORT ?? 5553);
const server = restify.createServer();
server.get('/', (_req, res, next) => { res.send({ framework: 'Restify', version: '12.1.0', message: 'hello' }); return next(); });
server.listen(port, '127.0.0.1', () => console.log(`Restify on ${port}`));
