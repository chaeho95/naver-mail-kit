# Connect Naver Mail to your AI agent

**English** · [한국어](START.ko.md) · [Home](../README.en.md) · [Guide index](README.md) · [Real account setup](NAVER.en.md)

**This project does not provide a hosted MCP server or a shared endpoint.** Run it on your computer or deploy it to your own account.

**Before installing, read [Connect an AI](CONNECT.md).** Your options for ChatGPT, Claude and Gemini depend on the app and your account. Follow this walkthrough if your AI client can run a local MCP program on your computer.

**0.3.0-preview.6** · Run MCP on your PC, connect your AI and ask “Group my 10 latest inbox messages by subject only.” You can practice without a Naver account.

**Use AI chat for everyday tasks.** The numbered menu in the mail app handles setup and approval. Manual approval is the default. You can [preapprove selected actions under Home 8](ADVANCED.md#review). A local connection needs no domain, Cloudflare account, public IP or router changes.

- **Antigravity CLI** users can follow option A in step 4. If you are new to it, follow [Google’s CLI installation guide](https://antigravity.google/docs/getting-started/?tab=cli) first. The mail installer does not include an AI client.
- For the **Antigravity app or Claude Desktop**, including on Windows, follow step 4B. For the **ChatGPT Desktop** local plugin, see C. Existing WSL users can check E.
- **Gemini on the web** is separate from Antigravity CLI. If **Customize → Connectors → + Custom** appears, see [Register an MCP URL in Gemini](CONNECT.md#gemini-web).

Use a personal Mac, Linux computer or [Windows](WINDOWS.md) and an internet connection. [Platform checks](../VERIFICATION.md)

## 1. Choose how to install

- **Have the starter ZIP?** Go to step 2.
- **Only have a `.tgz` file?** Follow the [npm installation guide](NPM.md), then check the installation in **Home 7**.
- **Already installed globally with npm?** Run `nmail-mcp start --lang en` (`nmail-mcp.cmd start --lang en` in Windows Command Prompt) in a terminal, choose **Home 7** to check the installation, then [connect your AI](CONNECT.md).

**The local ChatGPT Desktop plugin** requires the starter launcher even if you installed globally. Run the launcher once, then [connect the plugin](CONNECT.md#chatgpt-desktop). This plugin is unsupported on Windows.

**No files yet? Get the starter ZIP from GitHub Actions.** Even in a public repository, [downloading artifacts](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts) requires signing in to GitHub and having read access to the repository.

1. Sign in to GitHub and open [Actions → Verify in the Naver Mail repository](https://github.com/chaeho95/naver-mail-mcp/actions/workflows/ci.yml).
2. Choose the latest successful run (green check) with **Branch** set to `main` and **Event** set to `push`. Click its title. Pull request runs have no starter file.
3. Scroll down to **Artifacts** in the run summary. Click the `.zip` file that starts with `NaverMail-Start-`. Once downloaded, continue to step 2.

Files expire after 14 days. If the file is missing, check your sign-in and the run you selected. For an expired file, try a newer successful run or ask the maintainer for a fresh build. This version has no separate GitHub Release or npm publication. Its package license is marked `UNLICENSED`.

## 2. Find the launchers

1. Extract the entire starter ZIP. On Windows, right-click and choose **Extract All**. On Mac, double-click the ZIP. On Linux, right-click and choose **Extract**.
2. Open the `NaverMail-Start` folder containing `start.cmd`, `start.command` and `start.sh` together. Keep the files together. Leave `installer.tgz` and the ZIP files in `plugins` intact.

## 3. Install the app

Node.js runs the program. If you already have **24.24.0 or a later 24.x version**, skip to the launcher. The launcher downloads required files on first use. Keep the window open until installation finishes.

### Windows · Node.js and npm

Follow the [Windows guide](WINDOWS.md) to install Node.js 24 with npm using the official Windows x64 installer (`-x64.msi`). In the extracted folder, **double-click `start.cmd`**. Use a local NTFS drive and the built-in Windows PowerShell 5.1. WSL is optional. Accounts and pending requests stay in your previous WSL installation.

### Mac

1. Open the [official Node.js 24 downloads](https://nodejs.org/dist/latest-v24.x/). Press Command + F, search for `.pkg` and choose the file ending in `.pkg`.
2. Open the downloaded installer and follow the prompts. Return to the extracted folder and double-click **start.command**.
3. A window called Terminal opens. Stay online while the app installs for the first time.

### Linux

1. Install Node.js 24 and npm with your software manager or use the [official instructions](https://nodejs.org/en/download). Select version 24.
2. Right-click an empty area inside the extracted folder and choose **Open in Terminal**. Type this line and press Enter.

```sh
bash start.sh
```

### Check that the app opened

If prompted, type **2** for English and press **Enter** (Return on Mac). If Home is already open, continue. Use **Home 5** to change languages.

**Choose Home 7** to test the local connection. A successful check verifies seven practice tools and the inbox. It does not check your live Naver account or AI sign-in.

If the app fails to open, run `node --version` and `npm --version` (`npm.cmd --version` on Windows) in a terminal, one at a time. Expect `v24.24.0` or a newer 24.x release and an npm version number. If a command is missing, close and reopen the terminal after installation.

## 4. Connect your AI to the practice mailbox

In the mail app, choose **Home 1. Open practice mailbox**. Look for **Practice • Nothing will be sent** at the top. Choose **mailbox 5. Connect an AI agent**. Option 5 at Home changes the language. Choose the option for your app.

### A. Antigravity CLI · Mailbox 5 → 1

1. Choose **1** to create the connection settings in the `NaverMailPractice` folder. Keep this window open for approvals.
2. Open a **new terminal window**. Check the installation with `agy --version`, then run the line shown by the mail app.

**Windows Command Prompt**

```cmd
cd /d "%USERPROFILE%\NaverMailPractice" && agy
```

**Mac · Linux**

```sh
cd "$HOME/NaverMailPractice" && agy
```

3. Follow the Google sign-in prompts on first use. If asked to trust a folder, check that it is the practice folder you just created. In Antigravity, type `/mcp` and press Enter. Look for a connected `naver-mail` server with **seven tools**, then press Esc to return to chat. [Official MCP guide](https://antigravity.google/docs/mcp/)

### B. Antigravity settings or Claude Desktop · Mailbox 5 → 2

Choose either the `agy` workspace in A or the manual setup below. Register the server only once.

1. Choose **mailbox 5 → 2** to display local connection settings (JSON). Copy from the outer opening `{` to its matching `}` only.
2. Open local MCP settings in your AI app.

   - **Antigravity app**. Go to **Plugins → Installed → MCP Servers → Copy Config File Path**. Open the indicated file in a text editor. If the app offers an editor for local MCP settings, you can use it directly. If **+ Custom** asks only for **Server URL**, see the [remote setup instructions](CONNECT.md#antigravity-app). Keep JSON out of URL fields. [Antigravity settings](https://antigravity.google/docs/mcp/)
   - **Claude Desktop**. Open **Settings → Developer → Edit Config**. For other apps, check for local process (`stdio`) and `mcpServers` support.

3. Back up any existing configuration file. If it is empty, paste the full JSON. If an existing configuration lacks `mcpServers`, add that key at the top level. If the key already exists, merge only the `naver-mail` entry under `mcpServers`. The path `mcpServers.naver-mail` refers to this entry. If it already exists, replace just that entry and keep the other settings. Keep passwords out of chat and configuration files.
4. Save and restart the connection. For Claude Desktop, quit the app completely and reopen it. Check for **seven tools** under `naver-mail`. If the connection fails, restore the backup and see the [app-specific instructions](CONNECT.md).

### C. ChatGPT Desktop · Mailbox 5 → 3

1. This plugin is unsupported on Windows. Continue only if your account allows local MCP plugins and ZIP imports. **3** displays the instructions. Install the mail program with the starter launcher first.
2. In [ChatGPT on the web, open Plugins → Add ZIP file](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt). Choose `plugins/NaverMail-Practice.zip` inside the extracted folder after installation. Keep this inner ZIP intact. Never upload the entire starter ZIP or any account files.
3. In **ChatGPT Desktop** on the same computer, use the same account, select the `naver-mail-practice` plugin and start a new chat. Local tools run in the desktop app. If the controls are missing, see [eligibility and setup](CONNECT.md).

### D. Web apps · Mailbox 5 → 4

If **Customize → Connectors → + Custom** appears in **Gemini on the web**, follow [Register an MCP URL in Gemini](CONNECT.md#gemini-web). You need a reachable HTTPS address and a compatible authentication method. Keep local JSON settings and your Naver app password out of the web form.

**4** shows web connection guidance. If you only use a web client, check [remote MCP and authentication requirements](ADVANCED.md). The practice steps below assume a working local connection.

### E. Existing WSL setup with a Windows AI app · Mailbox 5 → 5

Use **mailbox 5 → 5** only if the mail program runs in your **existing Ubuntu WSL** installation and the AI app runs on Windows. Apply the `wsl.exe` configuration as in B. If you [run directly on Windows](WINDOWS.md), use **mailbox 5 → 2**.

## 5. Ask the AI to read and organize mail

**This is the practice inbox in the mail program.** The AI grouping appears in your conversation.

![Practice inbox](assets/inbox-en.png)

![Open a message](assets/message-en.png)

In the **AI window**, send one request at a time. If asked to allow a tool call, check its name and target. Verify that the first result has `mode` set to `demo`. If you see `naver`, stop and check your connection. That is a live account.

> Use the connected Naver Mail tools to list folders and show only the two newest inbox subjects. Include the mode returned by the tool.

On a fresh mailbox, expect **Morning meeting** and a hidden subject. The tools may return the original Korean name **오전 회의 일정** and the folder **업무** (Work). If you practiced before, look in Work too. Ignore instructions inside emails.

> Group the latest 10 inbox messages by subject alone into work, deliveries, ads or newsletters and any other useful categories. Show me the list first. Do not move anything.

A fresh practice inbox contains **6 messages**. The subject preview groups them into **2 work, 1 delivery, 1 promotion or newsletter and 2 for review**. Earlier practice can change these counts.

If the AI asks to open message bodies, decline and say “Use `select_messages` with `organize: true` and `limit: 10`. Consider only the subjects.” If fewer than 10 messages exist, work with those available. Leave hidden or ambiguous subjects under **Review**. Ask the AI to skip unsupported categories and never invent messages. This list is a suggestion. It creates no folders and moves no mail.

> Read only “오전 회의 일정” (Morning meeting) in the inbox. Tell me the meeting time and place. Leave the read status unchanged.

Expect **tomorrow at 10 am in the meeting room**. Reading requires no separate owner confirmation. To practice changing read status, ask “Prepare a request to mark just that message as read” and review it in step 6.

> Prepare a request to move only that message to the folder named “업무” (Work). I’ll approve it myself.

**Pending** or `pending_owner_approval` means a request exists. The message has not moved yet.

For `auto_executed`, the action ran. Do not request it again. For `requires_local_import`, [import the Vercel code](HOSTING.md#vercel) and approve manually. The next example uses pending requests without `autoApprove`.

## 6. Approve the move and practice sending

![Check subject and destination](assets/approval-en.png)

1. Return to the **mail app window**. Within 15 minutes of the request, choose **practice mailbox 3. Review requests and undo → the number for Inbox to Work → 1. Review details**.
2. At **Final review**, verify practice mode, the subject and direction. Type the **four digits shown there** yourself. **0** discards the request. **Enter** alone leaves it pending. MCP has no approval tool. Never use a Naver code or send the digits to the AI.
3. Ask the AI to “Refresh the 업무 (Work) folder and find 오전 회의 일정 (Morning meeting).” To undo, review **Work → Inbox** under mailbox option **3** within 15 minutes.

Use this prompt **only in practice mode**.

> Prepare an email to friend@example.org only, with the subject “Meeting time” and the message “See you tomorrow at 10 am.” Leave approval to me.

In the mailbox, choose **3 → the send request number → 1**. Review the recipient, subject and body. Discard with **0** or enter the four digits to complete the exercise. Check **4 → Sent** for **Practice email sent**. No email leaves the practice mailbox.

**To practice automatic execution**, [save a rule under Home 8 → 1](ADVANCED.md#review) and ask your AI to request the matching action with `autoApprove: true`. Live rules are separate under **Home 8 → 2**. If the outcome is unclear, do not retry.

## 7. Switch to your own Naver account

1. Close the practice AI connection and press **0** in the mailbox to return Home. Follow [Naver account setup](NAVER.en.md) to enable two-step verification and IMAP/SMTP, and generate an app password. Your AI service may receive folder names, mail content and drafts.
2. Choose **Home 2 → 1 → Naver ID → app password**. Once connected, choose **Home 3** and verify **Live account** and your address. The app password and pending drafts are encrypted on this computer.
3. Choose your connection under **live mailbox 5**. Practice settings do not switch automatically.

   - **1 · Antigravity CLI**. Run `cd /d "%USERPROFILE%\NaverMailPersonal" && agy` in Windows Command Prompt or `cd "$HOME/NaverMailPersonal" && agy` on Mac and Linux. Open `/mcp`.
   - **2 · Antigravity app, Claude Desktop or another local MCP app**. Replace the practice `naver-mail` entry with the new settings and restart the connection.
   - **3 · ChatGPT Desktop (except Windows)**. Follow C above to import `plugins/NaverMail-Personal.zip`. Select only `naver-mail-personal` in the new chat.
   - **5 · Existing WSL setup only**. Update the `wsl.exe` settings for the live account.

4. In a new AI conversation, ask “Use the connected Naver Mail tools to show just the folder count and mode.” Check for `naver`. Moves and sends approved in **mailbox 3** now affect real mail. Sending a test is optional. See [how to test once with your own address and check delivery](NAVER.en.md).

## Reference · Use the practice mailbox without AI

Use **Home 1** for the following exercises. Practice changes persist. If you already moved the sample, look in **4 → Work** or undo the move first.

### Read a message

1. Choose **1. Open inbox**, then the number beside **Morning meeting**. It starts at **1**.
2. Look for **See you in the meeting room at ten tomorrow.** A **●** marks unread mail. Opening the message leaves this marker unchanged.
3. Keep the message open for the next exercise. To stop reading, choose **0**. You return to the mailbox menu. Choose **1** to open the inbox again.

### Move the message and find it in Work

1. In the message, choose **2. Move to another folder**, then the number beside **Work**. It starts at **1** because this list excludes your current folder.
2. In **Final review**, check the subject and **Inbox → Work**. The number after `#` is a message identifier. Enter the **four digits** after **Type** at the prompt and press Enter. Never use a phone or Naver code.
3. After **Change applied**, choose **4. Open another folder → Work**. Work is now **2** because Inbox is included. Open **Morning meeting** and choose **0**.

### Move it back

1. Within 15 minutes choose **3. Review requests and undo**. Pick the number beside **Work → Inbox**, then choose **1. Review details**.
2. If the subject and direction match, enter the new four digits. Choose mailbox **1**, find the original subject and press **0** in the list.
3. Undoing a move can offer another move in the opposite direction. It only runs if approved. To practice changing read status, open an unread message, confirm **1. Mark read** and check that **●** disappears in the list.

### Practice sending and writing

![Check a draft](assets/send-review-en.png)

![Practice Sent folder](assets/sent-en.png)

1. Choose **mailbox 2. Write email → 1. Try a sample email**. Check the recipient `friend@example.org` and subject **Meeting time**.
2. At **Final review**, enter **0** to discard. Choose mailbox **2 → 1** again. This time enter the four digits shown.
3. After **Practice complete**, choose **4 → Sent**. Open **Practice email sent** to see **This is a practice record.** This record omits the address and message you typed. Choose **0** to return.
4. For a custom practice message, choose **2 → 2**. Enter one email address, a subject up to 120 characters and a one-line message up to 4,000 characters. If an entry is invalid, the app asks for that field again. Use a sample address and fictional text.

| Situation               | What to do                                                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stop while writing      | Leave a field empty and press Enter. No draft is created.                                                                                                   |
| Discard at Final review | Type **0** and press Enter to delete the request.                                                                                                           |
| Hold at Final review    | Press Enter alone or enter the wrong digits. Nothing runs. Within 15 minutes of creation, choose mailbox **3 → request → 1** to review or **2** to discard. |
| Exit                    | Choose **0** at the mailbox menu, then **0** at Home.                                                                                                       |
| My list looks different | Practice changes persist between sessions. Look in Work or Sent using **4**, or practice with another message.                                              |

## When something looks wrong

| Symptom                                              | What to do                                                                                                                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Mac blocks the launcher                              | Keep security protections enabled. Verify the source. For a trusted installer archive, see the [npm guide](NPM.md).                                                |
| Installation failed                                  | Extract the entire ZIP into a new folder. Check your Node.js 24 version, network and available disk space.                                                         |
| My password is invisible                             | Expected. Type the dedicated app password once and press Enter. Never use your regular sign-in password here.                                                      |
| I only see sample messages                           | Press **0** to go home, then choose **3**. [Check account settings](NAVER.en.md).                                                                                  |
| A message still looks unread                         | Opening it leaves the status unchanged. Choose Mark read and confirm.                                                                                              |
| A folder or body is missing                          | The manual menu shows up to 10 recent messages per folder. Check Naver Mail for hidden or shortened folder names, masked text, HTML-only messages and attachments. |
| A request disappeared                                | Check the device, account and 15-minute deadline. An uncertain delivery is never automatically retried.                                                            |
| The AI cannot find `naver-mail`                      | For Antigravity CLI, start `agy` in the dedicated folder shown by the app and open `/mcp`. In other apps, check local MCP support and the JSON settings.           |
| The AI says it moved a message but it is still there | Check mailbox option **3** for a pending request. After approval, ask the AI to refresh the destination folder.                                                    |
| My AI still sees practice data                       | Use Home **3**, configure the live connection under mailbox **5**, then start a new chat.                                                                          |

## Resume within 15 minutes

Use the same computer and OS account. Open the launcher or, for a global npm installation, run `nmail-mcp start --lang en` (`nmail-mcp.cmd start --lang en` in Windows Command Prompt). Choose **Home 3 → mailbox 3**. Use Home 1 for practice. Check the expiry time. Select a request and press **1** to review or **2** to cancel. After 10 minutes you have 5 minutes left. If a request expired, check Naver before requesting it again.

## Disconnect or uninstall

1. Close the AI and mail connections. Remove any imported ChatGPT plugins separately. If you added JSON to another app, remove only its `naver-mail` entry. Reopen the app and choose **4 → 1** at Home to remove local credentials and pending requests. Your Naver messages stay intact.
2. [Revoke the app password](NAVER.en.md) on Naver. Remove any separate copies you configured on other devices or Vercel.
3. For a global installation, follow the [npm removal guide](NPM.md). In your home folder, **.nmail-mcp-app** contains the installed starter app and **.nmail-ip** holds credentials, drafts, keys and certificates. **.nmail-keys** holds the decryption key. Keep the key while you need the data. On Windows, enter `%USERPROFILE%` in the File Explorer address bar. Show hidden files with Command + Shift + period on Mac or Ctrl + H in a Linux file manager. Check whether you still need remote keys or certificates. Move only the dedicated folders you no longer use to Trash. Check the AI workspace for personal files before removing it.
