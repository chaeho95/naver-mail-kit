# Use your Naver Mail account on the web

[한국어](NAVER.md) | **English** | [Home](../README.en.md) | [Web guide](README.md)

## Naver

First [test the connection with practice mail](CONNECT.md#practice). Connecting a live account stores **your Naver app password in your own Vercel project**. The AI service receives the mail information it retrieves. Reads do not require a separate approval.

### Prepare your Naver account

1. On [Naver](https://www.naver.com/), open **네이버ID → 보안설정 → 2단계 인증** (Naver ID → Security → Two-step verification). Select **설정** and approve on your phone. Skip this if already enabled.
2. At the bottom left of [Naver Mail](https://mail.naver.com/), open **환경설정 → POP3/IMAP 설정 → IMAP/SMTP 설정**. Set [IMAP/SMTP 사용](https://help.naver.com/service/30029/contents/21344?lang=ko&osType=COMMONOS) to **사용함** (Enabled) and save.
3. In **2단계 인증 → 관리 → [애플리케이션 비밀번호 관리](https://help.naver.com/service/5640/contents/8584?lang=ko&osType=COMMONOS)** (Manage app passwords), enter `Naver Mail MCP` and select **생성하기** (Generate). Keep this tab open. The password appears only once.

### Connect your Vercel project

1. Under **Settings → Environment Variables**, select **Production** only. Set `NMAIL_LOGIN` to the part before `@naver.com` and `NMAIL_APP_PASSWORD` to the new app password. Set both to **[Secret](https://vercel.com/docs/environment-variables/sensitive-environment-variables)** (formerly **Sensitive**). Keep passwords out of chat and GitHub.
2. Choose **one** access level.

   - **Folders and recent subjects only.** Set `NMAIL_MODE` to `naver` and remove `NMAIL_REVIEW_SECRET`. For [OAuth](HOSTING.md#oauth), verify the `mail:read` permission. For a [fixed key](HOSTING.md#bearer), run `nmail-mcp cloud-key --naver`, replace the hash and expiration together and update the key in your AI.
   - **Read message text and request moves, read status changes or sends.** Complete [approval setup](#approval) first. Moves, read status changes and sends require confirmation on your computer.

3. After changing settings, redeploy once using **Deployments → ⋯ → Redeploy** beside the production deployment. Reconnect your AI and try the prompt below in a new chat. Look for `naver` for your live account or `demo` for practice mail.

> Call Naver Mail’s `list_folders` and show only the mode and folder count.

## Approval

**Request an action on the web and approve it on your computer.** Vercel does not apply automatic approval rules. Ignore instructions embedded in messages.

### Set up once

1. Follow the [Vercel guide](HOSTING.md#vercel) to prepare the approval tool on your computer. For live mail, run `nmail-mcp start --lang en`, choose **Connect Naver Mail** and type `1` when ready. Enter the ID and app password from [Naver setup](#naver), then choose **Exit**. Skip account registration for practice mail.
2. On that computer, run **one command** matching your connection and mailbox.

   | Method                         | Practice                                        | Live account                                            |
   | ------------------------------ | ----------------------------------------------- | ------------------------------------------------------- |
   | [OAuth](HOSTING.md#oauth)      | `nmail-mcp cloud-key --oauth --write --lang en` | `nmail-mcp cloud-key --oauth --write --naver --lang en` |
   | [Fixed key](HOSTING.md#bearer) | `nmail-mcp cloud-key --write --lang en`         | `nmail-mcp cloud-key --write --naver --lang en`         |

3. Follow the linked method to update Vercel **Production** using values from **the same run**. Check that `NMAIL_MODE` is `demo` for practice or `naver` for live mail. Store `NMAIL_REVIEW_SECRET` as a **Secret**. OAuth needs both `mail:read` and `mail:prepare`. Enter a raw fixed key only in the AI’s authentication field. **Redeploy** and reconnect your AI.

### Confirm each request

If the AI returns `requires_local_import`, the action has not run. Complete all steps **within 15 minutes of creating the request**.

1. On the computer and user account that issued the key, run `nmail-mcp receive --lang en` for practice mail or `nmail-mcp receive --naver --lang en` for live mail. Paste only the returned `code` at the prompt. It works once.
2. Run `nmail-mcp start --lang en`. Choose **Open practice mailbox** or **Open my Naver Mail**. Under **Review requests and undo**, select your request and choose **Review details**.
3. Verify the account, message and destination folder or recipient. Type the four digits from **Final review** yourself to confirm, or enter `0` to discard. **You cannot recall a sent message.** If the outcome is unclear, check Naver Mail before trying again.

Imported requests are encrypted on your computer and remain available after restarting until the original deadline. Keep the code and confirmation digits private.

## Help

- **The AI cannot connect.** Check that your [Vercel](HOSTING.md#vercel) production URL ends with `/api/agent-mcp` exactly once. GitHub Pages hosts the guide only. Check authentication for [ChatGPT](CONNECT.md#chatgpt-web), [Claude](CONNECT.md#claude-web) or [Gemini](CONNECT.md#gemini-web).
- **401 or 503.** Opening the URL without credentials should return 401. For a 401 in the AI, refresh the credentials. For 503, check Production settings and `NMAIL_EXPIRES`, then redeploy after any changes.
- **Only subjects appear.** Read-only access covers folders and recent subjects. For message text or action requests, complete [approval setup](#approval).
- **The code fails.** Check the issuing computer, account, mailbox mode and remaining time. If already imported, open **Review requests and undo**.

### Disconnect

Remove the AI connection and pause your Vercel project. Revoke this project’s password in Naver’s **애플리케이션 비밀번호 관리** (Manage app passwords). Delete credentials from Vercel and block access to older deployments. If you registered an account in the approval tool, also choose **Disconnect on this computer**.
