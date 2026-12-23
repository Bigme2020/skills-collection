# Lanhu

Check that Lanhu MCP exposes `lanhu_get_designs` and `lanhu_get_ai_analyze_design_result`. If absent, prompt the user to install or register Lanhu MCP in their client. If disconnected, suggest checking service startup and reconnecting. For expired sessions, request renewed Lanhu sign-in. Verify `lanhu_get_design_slices` only when artwork requires it.

Call `lanhu_get_designs`, select the requested artboards, then call `lanhu_get_ai_analyze_design_result`. Reuse valid same-task results and recover display truncations from the same call. Request `lanhu_get_design_slices` only for needed artwork.

Bind each original screenshot to its artboard and state. It establishes composition and relationships. Use HTML/CSS for local values after identifying the element and relationship. Tokens clarify missing effects and properties. Verify how slices combine in the original before storing needed assets under project conventions.
