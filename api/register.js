import { webHandler } from '../dist/app/http/owner.js';
export default { fetch: webHandler(process.env) };
