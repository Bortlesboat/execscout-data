# ExecScout CLI

Run a lookup from GitHub with Node 20 or newer. No API key is needed.

```sh
npx --yes github:Bortlesboat/execscout-data#cli-v0.1.0 path AAPL NKE
```

For regular use, install the [release package](https://github.com/Bortlesboat/execscout-data/releases/tag/cli-v0.1.0) or the [Python client](python/).

```sh
npm install -g https://github.com/Bortlesboat/execscout-data/releases/download/cli-v0.1.0/execscout-0.1.0.tgz
execscout brief
execscout who NVDA
execscout search "Tim Cook"
execscout path AAPL NKE
execscout radar ADBE
execscout revolts
execscout card > daily.svg
```

Queries print JSON. Follow the dated evidence links before citing a record. `path` searches for direct connections and paths through one intermediary among covered boards. A missing path leaves other connections open. `revolts` lists director support up to 80% and pay support up to 70%. `card` writes a shareable SVG.

## Local MCP

The Node client runs a read-only server on your machine using public files from execscout.org. It needs an internet connection. Launch the installed executable in a client that accepts standard input and output.

```json
{"mcpServers":{"execscout":{"command":"execscout","args":["mcp"]}}}
```

From a checkout, use `node cli/execscout.mjs mcp`. All processing for the Node client is in the [standalone ES module](execscout.mjs). The [agent skill](../skills/execscout/SKILL.md) describes how to cite results. The Python client also supports stdio and forwards requests to the public [MCP endpoint](../mcp/).
