# snip-cli

Zero-dependency Node.js CLI for the Snip URL shortener. Requires Node 18+.

## Install

```sh
npm install -g .   # adds the `snip` command to PATH
```

Or run locally without installing:

```sh
node cli.js <command>
./snip <command>        # Unix / macOS
.\snip.cmd <command>    # Windows cmd
.\snip.ps1 <command>    # PowerShell
```

## Commands

| Command | Description |
|---|---|
| `snip add <url>` | Shorten a URL; prints the `shortUrl` |
| `snip ls` | List all links in an aligned table |
| `snip open <code>` | Open the original URL in the default browser |
| `snip help` | Show usage |

## Config

| Variable | Default | Description |
|---|---|---|
| `SNIP_API` | `http://localhost:3000` | Backend base URL |

## Example session

```
$ snip add https://github.com/angular/angular
http://localhost:3000/Ab3xY7

$ snip ls
CODE    HITS  URL
------  ----  ---------------------------------
Ab3xY7     0  https://github.com/angular/angular

$ snip open Ab3xY7
https://github.com/angular/angular   ← opens in browser
```

## Error handling

Invalid input, unknown code, or unreachable backend → printed to **stderr**, exits **1**.
