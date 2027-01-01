import { resourceHandler } from '../dist/vercel.js';
export default { fetch: resourceHandler(process.env) };
