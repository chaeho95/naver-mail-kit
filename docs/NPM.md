# Run Naver Mail MCP from the installer you received

**English** · [한국어](NPM.ko.md) · [Home](../README.en.md) · [Guide index](README.md) · [Connect your AI](CONNECT.md)

**This project does not provide a hosted MCP server or a shared endpoint.** The online guide provides documentation only. Run the server on your computer or [deploy it to your own account](HOSTING.md). After setup, make mail requests in AI chat. The numbered menu handles connections and [approval settings](ADVANCED.md#review).

**Preview version 0.3.0-preview.6 is unpublished on npm.** Use npm to run the `installer.tgz` file you already have. No npm login is needed. If you need the file, sign in to GitHub and [get the starter ZIP from Actions → Verify](START.md). Avoid installing a package just because its name matches.

## 1. Open the folder containing the installer

Extract the starter ZIP and find `installer.tgz` inside the `NaverMail-Start` folder. Leave `installer.tgz` intact. If you received it separately, verify its source first.

- **Mac** — In Terminal type `cd` and a space, drag the **folder** containing the file from Finder into the window, then press Return.
- **Linux** — Right-click in that folder and choose **Open in Terminal**.
- **Windows** — Install [Node.js 24 and npm](WINDOWS.md). In File Explorer, open the folder with the archive. Type `cmd` in the address bar and press Enter to open **Command Prompt**. You can skip WSL.

Run each line separately. You need [Node.js 24](https://nodejs.org/dist/latest-v24.x/) **version 24.24.0 or later in the 24.x series**. Check for an npm version and the filename. If the file is missing, check which folder you opened.

**Windows Command Prompt**

```cmd
node --version
npm.cmd --version
dir installer.tgz
```

**Mac · Linux**

```sh
node --version
npm --version
ls ./installer.tgz
```

If your file is named `chaeho95-naver-mail-mcp-0.3.0-preview.6.tgz`, replace only `./installer.tgz` in the commands with `./chaeho95-naver-mail-mcp-0.3.0-preview.6.tgz`.

## 2. Practice without a global install

Stay online for the first run so npm can download dependencies. Paste this line into your terminal and press Enter.

**Windows Command Prompt**

```cmd
npm.cmd exec --yes --package=./installer.tgz -- nmail-mcp start --lang en
```

**Mac · Linux**

```sh
npm exec --yes --package=./installer.tgz -- nmail-mcp start --lang en
```

1. Choose **Home 7. Test the local MCP server**. Look for **Local check passed** and confirmation of seven tools and the practice inbox. You need no Naver account or real mail.
2. Choose **Home 6 → 1** for practice mail and follow the [instructions for your AI](CONNECT.md). Ask “Show only the folder names and mode from the connected Naver Mail tools.” Look for `demo` and `INBOX`.
3. Choose **Home 0** to exit. To reopen, run the same command in the same folder. For Korean, change the final `en` to `ko`.

This project's **ChatGPT Desktop local plugin** is unsupported on Windows. On supported platforms, run the [launcher](START.md) once and import only `plugins/NaverMail-Practice.zip` to practice. Installing with npm alone cannot run that plugin.

## 3. Optional global installation for repeat use

Install once if you want to run `nmail-mcp` from any folder. If you already connected an AI, update its settings to use the new executable path.

**Windows Command Prompt**

```cmd
npm.cmd install --global --ignore-scripts ./installer.tgz
nmail-mcp.cmd check
nmail-mcp.cmd start --lang en
```

**Mac · Linux**

```sh
npm install --global --ignore-scripts ./installer.tgz
nmail-mcp check
nmail-mcp start --lang en
```

- `check` verifies practice folder access. Test your AI connection separately.
- For a permission error, use step 2. If the command is missing, reopen the terminal. Check the path with `where nmail-mcp.cmd` on Windows or `command -v nmail-mcp` on Mac and Linux.
- For real mail, follow [Naver setup](NAVER.en.md), then use **Home 2 → 1**. Check your address in **Home 3** and reconnect the AI with **mailbox 5**. Review pending requests under **mailbox 3**.

## 4. Settings and global removal

In Windows Command Prompt, use `nmail-mcp.cmd` for `nmail-mcp` and `npm.cmd` for `npm` in the remaining commands.

- `nmail-mcp config --write` prints settings for seven practice tools. Merge only the `naver-mail` entry under `mcpServers` into your existing settings.
- `nmail-mcp site` creates an offline guide called `index.html` with real screenshots in the current folder. Run it in an empty folder. It does not overwrite files or publish anything online.

To disconnect your account too, first close AI connections and choose **Home 4 → 1** in the program. [Revoke the Naver app password](NAVER.en.md) separately. Exit the program, then remove the global installation with this command.

**Windows Command Prompt**

```cmd
npm.cmd uninstall --global @chaeho95/naver-mail-mcp
```

**Mac · Linux**

```sh
npm uninstall --global @chaeho95/naver-mail-mcp
```

The [launcher installation](START.md), AI settings, account files and any exported `index.html` are managed separately.

## 5. Check public npm availability

This [npm view](https://docs.npmjs.com/cli/v11/commands/npm-view/) command queries public package details without installing or running anything.

```sh
npm view @chaeho95/naver-mail-mcp name version homepage repository.url maintainers.name --registry=https://registry.npmjs.org/
```

An `E404` means the public package could not be verified under that name. Use the file in step 2. A successful lookup alone cannot establish that a release is official.

**Only after publication on npm.** The package is marked `UNLICENSED`. Publishing on npm is a separate step. Check for an npm release notice in the [repository README](../README.en.md), then compare the name, version, publisher and repository on the [official npm site](https://www.npmjs.com/). The package page would be `https://www.npmjs.com/package/@chaeho95/naver-mail-mcp` if the current name is retained. The examples are commented out to avoid accidental installation. Once verified, replace `VERSION` with the announced version. Choose the first line to download the archive only, or the second to install globally.

```sh
# npm pack --ignore-scripts @chaeho95/naver-mail-mcp@VERSION
# npm install --global --ignore-scripts @chaeho95/naver-mail-mcp@VERSION
```
