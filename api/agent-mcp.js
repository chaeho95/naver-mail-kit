import { cloudHandler } from '../dist/vercel.js';
export default { fetch: cloudHandler(process.env) };
