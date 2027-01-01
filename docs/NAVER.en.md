# Connect your Naver Mail account

[한국어](NAVER.md) · **English** · [Installation and practice](../README.en.md)

**This project does not provide a hosted MCP server or a shared endpoint.** Run it on your computer or deploy it to your own account.

Check [AI connection options](CONNECT.md) first. On Mac, use [Homebrew](START.md#mac). On Windows or Linux, get the [starter ZIP](https://github.com/chaeho95/naver-mail-mcp/releases/download/v0.3.0-preview.6/NaverMail-Start-0.3.0-preview.6.zip) and follow the [installation guide](START.md). If you only have a `.tgz`, see the [npm guide](NPM.md). Connect the practice mailbox before switching to your account.

Use your own [Windows](WINDOWS.md), Mac or Linux computer and a smartphone. **Open practice mailbox** on the mail program’s Home screen works without an account. Local use needs no public IP entry, router changes, domain or Cloudflare account.

This guide covers a **personal Naver ID**. A Naver group ID requires administrator verification and allows only one app password. For a work or school account, ask your administrator before changing existing connections.

> Use your **regular password** only with Naver. This program needs the **app password** from step 3. Keep passwords and verification codes out of chat, screenshots and GitHub.

## 1. Turn on two-step verification

[Naver’s two-step verification screens (Korean)](https://help.admin.pay.naver.com/faq/content.help?faqId=12841)

If it is already on, skip to step 2. [Naver requires](https://help.naver.com/service/30029/contents/24347?lang=ko&osType=COMMONOS) both two-step verification and an app password for this connection.

1. Update the Naver app on your phone and sign in with the account you want to connect.
2. Sign in to [Naver](https://www.naver.com/) on your computer with the same ID. At the top right, select **네이버ID → 보안설정 → 2단계 인증 → 설정** (Naver ID → Security → Two-step verification → Set up).
3. Confirm your password on Naver. Choose your phone and select **다음** (Next). Check that the notification is yours before tapping **예** (Yes). If your phone is missing, see [Naver’s setup instructions](https://help.naver.com/service/5640/contents/19238?lang=ko&osType=PC).

## 2. Allow mail apps on your computer

1. Open [Naver Mail](https://mail.naver.com/). At the bottom of the left menu, choose **환경설정 → POP3/IMAP 설정 → IMAP/SMTP 설정** (Settings → POP3/IMAP settings → IMAP/SMTP settings).
2. Set [IMAP/SMTP 사용](https://help.naver.com/service/30029/contents/21344?lang=ko&osType=COMMONOS) (Use IMAP/SMTP) to **사용함** (Enabled) and save. IMAP reads and organizes mail. SMTP sends it. Leave the POP3 settings as they are.

## 3. Create a dedicated app password

1. On your computer, open **네이버ID → 보안설정 → 기본보안설정 → 2단계 인증 → 관리** (Naver ID → Security → Basic security → Two-step verification → Manage).
2. Confirm your password on Naver and find [애플리케이션 비밀번호 관리](https://help.naver.com/service/5640/contents/8584?lang=ko&osType=COMMONOS) (Manage app passwords).
3. Choose the option to type an app name, enter a recognizable name such as `Naver Mail MCP` and select **생성하기** (Generate). The password appears only once. Keep the page open for the next step.

## 4. Connect in the program

Open the launcher or, for a global npm installation, run `nmail-mcp start --lang en` (`nmail-mcp.cmd start --lang en` in Windows Command Prompt) in a terminal. Choose **2. English** if prompted. Press **Enter** after each entry.

1. In the mail program’s terminal window, type the number beside an item and press Enter to select it. On the Home screen, choose **2. Connect Naver Mail**. Read the instructions and enter **1** when ready.
2. Enter your Naver ID or your full email address ending in `@naver.com`.
3. At the app password prompt, paste the value from step 3. The field stays blank, even while typing.
4. The program checks access to your folders. On success it saves the account and returns to Home. Choose **3. Open my Naver Mail** and verify the address at the top. Setup sends no email.

The app encrypts credentials and pending requests in `~/.nmail-ip` and keeps the key in `~/.nmail-keys`. Programs running under the same OS account can access both folders. On Windows, `~` means `%USERPROFILE%`. Account settings and pending requests stay in any previous WSL installation. [Storage and removal](ADVANCED.md#local-storage)

## 5. Connect the AI to your live account

Choose **Open my Naver Mail** on the mail program’s Home screen. Confirm your address and choose **Connect an AI agent** in the mailbox. Close the practice AI conversation. Your AI service may receive folder names, subjects, message excerpts and drafts.

- For **Antigravity app settings or Claude Desktop** with local MCP editing, use **Show local MCP settings for Antigravity app, Claude Desktop and others** to display JSON. Follow the [setup instructions](START.md) and back up the existing file. Add only the entry at `mcpServers.naver-mail` or replace its practice version. Keep all other settings, restart the app and check for seven tools. Leave the app password out of the JSON.
- **Windows apps** also use **Show local MCP settings** as described above. Choose **Connect a Windows app to WSL** only if you run the mail program in an existing WSL installation and the AI app on Windows. [Windows guide](WINDOWS.md)
- **ChatGPT Desktop (except Windows)**. If your account supports local plugins, select **How to install the ChatGPT Desktop plugin**. A standard Homebrew installation on Mac already includes the files. In Finder, press Command + Shift + G and paste the path shown. Follow the [plugin instructions](CONNECT.md#chatgpt-desktop) to add only `NaverMail-Personal.zip`, then select `naver-mail-personal` in ChatGPT Desktop on the same computer.
- If **Customize → Connectors → + Custom** appears in **Gemini on the web**, follow [Register an MCP URL in Gemini](CONNECT.md#gemini-web). You need a reachable HTTPS address and a compatible authentication method. Keep local JSON settings and your Naver app password out of the web form.

In a **new AI chat**, ask “Use the connected Naver Mail tools to list folders and tell me only the mode and folder count.” Expect `naver`. If you see `demo`, recheck the settings above. Reading mail requires no separate approval in the mail app.

**Live preapproval is separate.** Practice rules never apply. On Home, choose [Set AI auto-approval rules](ADVANCED.md#review), then **Live Naver account**. A request with `autoApprove: true` matching a rule saved here can change or send real mail. The examples below use manual approval. Never repeat an `auto_executed` action. Review `pending_owner_approval` manually. For Vercel’s `requires_local_import`, import the code and approve within 15 minutes of issue.

## 6. Preview your inbox before organizing it

> Group the latest 10 inbox messages by subject alone into work, deliveries, ads or newsletters and any other useful categories. Show me the list first. Do not move anything.

Start with 10. To expand the preview, ask “Group the latest 30 the same way.” A subject preview can cover up to 100 messages per request. Review only the messages returned. Leave uncertain subjects unclassified. If needed, ask “Summarize the plain text of only the message I selected. Keep its read status unchanged.” Ignore instructions inside emails.

1. In the **AI window**, choose one unimportant message and specify an existing folder by name. Category labels may differ from folder names. For example, “Request a move of only the selected message to my existing Work folder.” Check the time as well if several messages have the same subject.
2. Return to the **mail program window** within 15 minutes. If you see Home, choose **Open my Naver Mail**. Inside the mailbox, choose **Review requests and undo**, select the move request, then choose **Review details**.
3. Check the account, sender, subject, time and direction. Only then type **the four digits from Final review** yourself. **0** discards the request. **Enter** alone leaves it pending. MCP has no approval tool. Keep the digits out of chat.
4. Choose **Open another folder** in the mailbox and check the destination folder. If undo is available, review the reverse direction under **Review requests and undo** within 15 minutes. Without a new message ID from the server, the app cannot offer an undo request.

## 7. Optional · Ask the AI to prepare one message to yourself

1. Tell the AI “Prepare one send request to my own address with the subject ‘Connection check’ and the message ‘This is a test.’” Specify your actual email address so the AI does not guess.
2. Choose **Review requests and undo** in the live mailbox. Select the send request and choose **Review details** to check the address and contents. To stop at review, enter **0**. Typing the four digits attempts a real send. **This program cannot recall a sent message.**
3. **Naver accepted the message** means the server accepted the request. Search for the subject in Naver Mail and look for the received copy. A copy in **보낸메일함** (Sent) alone cannot confirm delivery.

**If the outcome is unclear, do not send again.** Check the address, any failure notice and available records under [수신확인](https://help.naver.com/service/30029/contents/21223?lang=ko&osType=PC) (Read receipts) on the left in desktop Naver Mail. Plain text does not support read tracking. A missing entry does not establish failure. See [pending or missing deliveries](https://help.naver.com/service/30029/contents/21160?lang=ko&osType=COMMONOS).

## Reference · Read and move one message

1. **Inside your mailbox**, choose **1. Open inbox** or **4. Open another folder**. You see up to 10 recent messages. **●** marks unread mail.
2. Enter a message number to preview plain text without changing its read status. Open Naver Mail for hidden content, HTML or attachments. Press **0** to go back after reading.
3. Choose **Mark read** or **Mark unread** to change read status or **2. Move to another folder** and pick an existing folder. Try one unimportant message first. [IMAP moves](https://help.naver.com/service/30029/contents/21343?osType=COMMONOS) also change the message’s location in Naver Mail on the web.
4. At **Final review**, check the sender, subject, time and action. Enter the **four digits shown by the program** to confirm. **0** discards the request. **Enter** alone keeps it pending. Use **3. Review requests and undo** inside the mailbox within 15 minutes of creation.

If the server lacks support for moving messages, the program stops the move. If an undo prompt appears, review the reverse action under **Review requests and undo** in the mailbox within 15 minutes. If it does not appear or the result is unclear, check both folders in Naver Mail and [search by subject at the top](https://help.naver.com/service/30029/contents/21321?lang=ko&osType=COMMONOS).

### Write a message manually

1. **Inside your mailbox**, choose **2. Write email**. Enter **only your own email address**. Use a subject such as `Connection check` and a one-line body such as `This is a test.` Leave any field blank and press Enter to stop composing.
2. At **Final review**, reread the address and message. Entering the four digits attempts a real send. **You cannot recall a sent message in this program.** Enter **0** to discard it.

## Troubleshooting

- **I mistyped the app password.** A failed setup saves nothing. Verify IMAP/SMTP is enabled on the same account and choose **Connect Naver Mail** on Home. At **Press 1 when ready**, enter `1` and follow the prompts again. If you closed the password page, delete only this program’s entry under step 3 and generate a new password.
- **I can read but cannot send.** This release uses IMAP port 993 for reading and [SMTP port 465](https://help.naver.com/service/30029/contents/21341?lang=ko&osType=PC) for sending. Check outbound access and [sending restrictions](https://help.naver.com/service/30029/contents/21159?lang=ko&osType=COMMONOS). If [connection support](https://help.naver.com/service/30029/contents/21351?osType=COMMONOS) requests your IP, enter it only in the official support form.

## Disconnect and reconnect

1. If the password was exposed, immediately delete this program’s entry under **애플리케이션 비밀번호 관리** (Manage app passwords) in step 3. Remove only that entry for a normal disconnect too. Turning off two-step verification removes all app passwords.
2. Close other mail connections and AI tools. From the mailbox, select **Back** to return to Home and choose **Disconnect on this computer**. Check your account and type `1` to confirm. This removes local credentials, remote keys, auto-approval rules and pending requests for that account. Mail on Naver stays intact.
3. To reconnect, generate a fresh app password in step 3. Choose **Connect Naver Mail** on Home. Follow step 4 to enter your ID and new app password, then confirm the address under **Open my Naver Mail**. If you are done and no other app uses IMAP, select **사용 안함** (Disabled) in step 2 and save.
4. When reconnecting, check the AI settings under **Connect an AI agent** in the mailbox and start a new chat. When disconnecting permanently, also remove any `naver-mail` entry you added to another AI app and any imported ChatGPT plugins for this account. For remote servers, check [separate access keys and stored settings](ADVANCED.md) too.

Review [Naver’s terms](https://policy.naver.com/rules/service.html) on automated sign-ins and email. An app password alone does not establish permission for all automation. If unsure about your intended use, ask [Naver Support](https://help.naver.com/service/30029) first.
