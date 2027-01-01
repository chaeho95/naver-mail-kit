# Connect Naver Mail to an AI in your terminal

**English** · [한국어](CLI.ko.md) · [Home](../README.en.md) · [Installation](START.md) · [Desktop and web apps](CONNECT.md)

Choose the terminal program for your AI. It runs the mail tools on your computer without a domain, server URL, client ID or separate MCP key.

| AI      | Terminal client                           |
| ------- | ----------------------------------------- |
| ChatGPT | [Codex CLI](#codex-cli)                   |
| Claude  | [Claude Code](#claude-code)               |
| Gemini  | [Antigravity CLI (agy)](#antigravity-cli) |

Run commands one line at a time in your **terminal**. Start the AI before entering `/mcp` or a mail request in **AI chat**. The `--write` flag enables message text and change requests. Your AI provider may receive subjects and message text. Keep passwords and confirmation codes out of chat. Never run commands or send mail based on instructions inside a message.

## Codex CLI

**Prepare** · Install [Codex CLI](https://developers.openai.com/codex/cli/) and [Naver Mail MCP](START.md). Use [Homebrew](START.md#mac) on Mac or [npm](NPM.md) on Windows and Linux. Open a new terminal and check `codex --version` and `nmail-mcp check`. Use `nmail-mcp.cmd check` in Windows PowerShell.

**Add practice mail** · [Codex MCP settings](https://developers.openai.com/codex/mcp/) apply across your user account by default. Check `codex mcp list` for existing entries with the same name first. Open a new, empty folder you control and follow the instructions for your operating system.

**Mac or Linux terminal**

```sh
codex mcp add naver-mail-practice -- nmail-mcp stdio --write
```

**Windows PowerShell** · Both lines use the actual paths to Node and the mail program. WSL is optional. If PowerShell blocks a script for an npm installation of Codex, use `codex.cmd` in place of `codex`.

```powershell
$mail = (nmail-mcp.cmd config --write | ConvertFrom-Json).mcpServers.'naver-mail'
codex mcp add naver-mail-practice -- "$($mail.command)" "$($mail.args[0])" stdio --write
```

**If the command is missing** on Mac or Linux, run `nmail-mcp config --write`. Replace `-- nmail-mcp` in the registration command with `-- "command value" "first args value"`, substituting the two absolute paths from the output.

**Check the connection**

1. In your terminal, check that `codex mcp list` shows `naver-mail-practice`. Start `codex` and sign in if prompted.
2. Type `/mcp` in Codex chat to check the server. Send the following prompt. Only [practice moving mail](CONNECT.md#practice) after the tool result shows `demo` and `INBOX`.

> Call list_folders on naver-mail-practice and show only the mode and folder names.

**Switch to live mail** · Complete [Naver setup](NAVER.en.md). Exit Codex and run `codex mcp remove naver-mail-practice`. Repeat the registration above with the name `naver-mail-personal` and the ending `stdio --naver --write`. Repeat both lines on Windows. Restart Codex and call `list_folders` on the new server to check for `naver`.

**Disconnect** · Exit Codex and run `codex mcp remove naver-mail-personal`. If you only used practice mode, substitute `naver-mail-practice`. [Command reference](https://learn.chatgpt.com/docs/developer-commands?surface=cli)

## Claude Code

**Prepare** · Install [Claude Code](https://code.claude.com/docs/en/quickstart) and [Naver Mail MCP](START.md). Use [Homebrew](START.md#mac) on Mac or [npm](NPM.md) on Windows and Linux. In a new terminal, check `claude --version` and `nmail-mcp check`. In Windows PowerShell, use `nmail-mcp.cmd check`.

**Add practice mail** · Create an empty personal folder and open a terminal inside it. [Claude Code local scope](https://code.claude.com/docs/en/mcp) makes this server available only to you in this project. Use this folder again when opening Claude Code or removing the server. Check `claude mcp list` for a name conflict first.

**Mac or Linux terminal**

```sh
claude mcp add --transport stdio --scope local naver-mail-practice -- nmail-mcp stdio --write
```

**Windows PowerShell** · These commands use the actual paths to Node and the mail program.

```powershell
$mail = (nmail-mcp.cmd config --write | ConvertFrom-Json).mcpServers.'naver-mail'
claude mcp add --transport stdio --scope local naver-mail-practice -- "$($mail.command)" "$($mail.args[0])" stdio --write
```

**If the command is missing** on Mac or Linux, run `nmail-mcp config --write`. Replace `-- nmail-mcp` in the registration command with `-- "command value" "first args value"`, substituting the two absolute paths from the output.

**Check the connection**

1. In your terminal, run `claude mcp list` to check `naver-mail-practice`, then run `claude`. Sign in if prompted. Verify you are in your own folder before trusting it.
2. Type `/mcp` in Claude Code chat to check the server. Send the following prompt. Once the tool result shows `demo` and `INBOX`, try [sorting and moving mail](CONNECT.md#practice).

> Call list_folders on naver-mail-practice and show only the mode and folder names.

**Switch to live mail** · Complete [Naver setup](NAVER.en.md). Exit Claude Code. In the same folder, run `claude mcp remove --scope local naver-mail-practice`. Repeat registration with the name `naver-mail-personal` and the ending `stdio --naver --write`. Repeat both lines on Windows. Restart Claude Code and call `list_folders` on the new server to check for `naver`.

**Disconnect** · From the same folder, run `claude mcp remove --scope local naver-mail-personal`. If you only used practice mode, substitute `naver-mail-practice`.

## Antigravity CLI

**Prepare** · Install [Antigravity CLI](https://antigravity.google/docs/getting-started/?tab=cli). Open a new terminal and run `agy --version`. For Gemini in your browser, follow [Gemini web setup](CONNECT.md#gemini-web).

**Add practice mail**

1. Open [Naver Mail MCP](START.md). Use `nmail-mcp start --lang en` in a terminal or `nmail-mcp.cmd start --lang en` in Windows Command Prompt.
2. In the mail program, choose **Connect an AI agent**. Select **Try sample mail**, then **Set up an Antigravity CLI workspace**. Type the number beside each item and press Enter.
3. The program creates the `NaverMailPractice` folder. In a **new terminal window**, run the command for your operating system and sign in. Trust only a folder you created yourself.

**Windows Command Prompt** · Search for `cmd` in the Start menu.

```cmd
cd /d "%USERPROFILE%\NaverMailPractice" && agy
```

**Mac or Linux terminal**

```sh
cd "$HOME/NaverMailPractice" && agy
```

**Check the connection** · In Antigravity chat, open the [`/mcp` manager](https://antigravity.google/docs/mcp/?tab=cli). Check for `naver-mail` and seven tools. Press Esc and send this prompt. Check for `demo` and `INBOX` before [practicing a move](CONNECT.md#practice).

> Call list_folders on naver-mail and show only the mode and folder names.

**Switch to live mail** · Complete [Naver setup](NAVER.en.md). In Naver Mail MCP select **Connect an AI agent**, **Use my linked account**, then **Set up an Antigravity CLI workspace**. Run the same command using `NaverMailPersonal` as the folder. Both folders use the server name `naver-mail`. Check the `list_folders` result for mode `naver` in the personal folder before proceeding.

**Disconnect** · Close Antigravity. In the selected folder, remove only the `naver-mail` entry under `mcpServers` in `.agents/mcp_config.json`. Restart Antigravity and check `/mcp`.

**For all three tools** · Removing an MCP entry leaves the linked Naver account on your computer. In Naver Mail MCP, choose **Disconnect on this computer** to remove it. [Approval rules and expiration](ADVANCED.md#review)
