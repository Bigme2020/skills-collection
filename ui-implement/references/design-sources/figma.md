# Figma

Use the official **Figma Desktop MCP** server (default `http://127.0.0.1:3845/mcp`). Check for `get_design_context` and `get_screenshot`. If missing, guide the user through the applicable steps only. Install or open Figma Desktop, sign in, open the design, enable the desktop MCP server in Dev Mode, register the local URL in the MCP client if needed and reconnect. In Pi, reload with `/reload` after configuration changes. Check `get_metadata` when needed for large nodes.

Follow the [official Figma MCP workflow](https://github.com/figma/mcp-server-guide). Confirm the open file matches the supplied link and use its node ID or the confirmed desktop selection. Report missing access or an ambiguous selection.

1. Run `get_design_context` for the exact target. Recover display-only truncation from the same call. If the server omitted detail due to size, use `get_metadata` to locate the necessary children, then request their context individually. Keep their relationship to the parent.
2. Run `get_screenshot` for the matching frame, variant and state. Preserve the original with its node identity. Resolve layout, typography and styling from context and screenshot together. Consult variable definitions and Code Connect mappings when available and relevant.
3. With both context and screenshot available, retrieve required image and SVG assets from the supplied sources while accessible. Store deliverable resources according to project rules. Reuse mapped components and translate sample code to the project stack.
