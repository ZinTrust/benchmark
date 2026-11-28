import express from 'express';
const port = Number(process.env.PORT ?? 5551);
const app = express();
app.get('/', (_req, res) => res.json({ framework: 'Express.js', version: '5.3.0', message: 'hello' }));
app.listen(port, '127.0.0.1', () => console.log(`Express.js on ${port}`));
