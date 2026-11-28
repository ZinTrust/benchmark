import Koa from 'koa';
const port = Number(process.env.PORT ?? 5554);
const app = new Koa();
app.use((ctx) => { ctx.body = { framework: 'Koa', version: '3.3.0', message: 'hello' }; });
app.listen(port, '127.0.0.1', () => console.log(`Koa on ${port}`));
