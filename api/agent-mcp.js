import { cloudHandler } from '../dist/vercel.js';
import { sendMail } from '../dist/smtp.js';
export default { fetch: cloudHandler(process.env, undefined, sendMail) };
