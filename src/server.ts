import { startServer } from './main.js';

const app = await startServer(Number(process.env.PORT || 3000));
console.log(`Provider manager: ${await app.getUrl()}`);
