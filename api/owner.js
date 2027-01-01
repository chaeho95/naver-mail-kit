import { webHandler } from '../dist/web.js';
import { sendMail } from '../dist/smtp.js';
export default { fetch: webHandler(process.env, undefined, undefined, sendMail) };
