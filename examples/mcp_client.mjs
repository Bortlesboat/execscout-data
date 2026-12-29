// Zero-dependency Node 20+ example calling ExecScout's live read-only MCP server.
// Usage: node examples/mcp_client.mjs
const ENDPOINT = 'https://execscout.org/mcp';

async function rpc(id, method, params = {}) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const init = await rpc(1, 'initialize', { protocolVersion: '2025-03-26', clientInfo: { name: 'example', version: '1.0' } });
console.log('Connected:', init.result.serverInfo);

const tools = await rpc(2, 'tools/list');
console.log('Tools:', tools.result.tools.map(t => t.name).join(', '));

const cook = await rpc(3, 'tools/call', { name: 'get_person', arguments: { person: 'tim-cook' } });
console.log('\nTim Cook unified record:', JSON.stringify(cook.result.structuredContent, null, 2));

const jan = await rpc(4, 'tools/call', { name: 'list_ceo_changes', arguments: { status: 'upcoming', month: '2027-01' } });
console.log(`\nJan 2027 CEO handovers: ${jan.result.structuredContent.totalMatches}`);
