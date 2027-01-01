import { resourceHandler } from '../dist/app/http/agent.js';
export default { fetch: resourceHandler(process.env) };
