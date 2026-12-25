/**
 * The stdio bridge's entry in claude_desktop_config.json, as the Swedish and
 * the English guide to connecting Claude both show it (a list item's code
 * block, indented three spaces). mcp-remote is the common stdio-to-HTTP
 * bridge: it sends the key as a Bearer header to our short MCP address
 * (src/app/mcp), so the reader sees no other service's name or variable,
 * and no bridge default can point the key at another host.
 */
export const CLAUDE_DESKTOP_BRIDGE_CONFIG = `   \`\`\`json
   {
     "mcpServers": {
       "bokforing-ai": {
         "command": "npx",
         "args": ["-y", "mcp-remote", "https://app.bokföring.ai/mcp", "--header", "Authorization:\${AUTH_HEADER}"],
         "env": {
           "AUTH_HEADER": "Bearer bokforing_sk_test_..."
         }
       }
     }
   }
   \`\`\`
`
