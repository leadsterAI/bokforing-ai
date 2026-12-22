/**
 * The stdio bridge's entry in claude_desktop_config.json, as the Swedish and
 * the English guide to connecting Claude both show it (a list item's code
 * block, indented three spaces). ACCOUNTED_URL points the published bridge at
 * our own MCP address instead of its default host.
 */
export const CLAUDE_DESKTOP_BRIDGE_CONFIG = `   \`\`\`json
   {
     "mcpServers": {
       "bokforing-ai": {
         "command": "npx",
         "args": ["-y", "accounted-mcp"],
         "env": {
           "ACCOUNTED_API_KEY": "bokforing_sk_test_...",
           "ACCOUNTED_URL": "https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=claude-desktop",
           "ACCOUNTED_CLIENT": "claude-desktop"
         }
       }
     }
   }
   \`\`\`
`
