import { connectionNotice, webHandler } from '../dist/web.js';
export default { fetch: webHandler(process.env, undefined, undefined, connectionNotice()) };
