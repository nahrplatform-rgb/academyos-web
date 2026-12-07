# AcademyOS — Claude Code with Signor

## Quick start
```bash
claude-cheap    # Signor cheap channel (default model: claude-sonnet-5-5)
claude-prod     # Signor production channel (default model: claude-sonnet-5-5)
```

Override model: `claude-cheap --model claude-opus-5-5`

## Full context
Read `AGENTS.md` for the complete engineering contract, delivery workflow, and project rules. This file is the Claude Code entry point; AGENTS.md is the authoritative source.

## Available Signor Claude models (cheap & prod)
- `claude-sonnet-5-5` (default — best balance)
- `claude-opus-5-5` (most capable)
- `claude-sonnet-5`, `claude-opus-5`
- `claude-opus-4-8`, `claude-opus-4-7`, `claude-opus-4-6`
- `claude-sonnet-4-6`
- `claude-haiku-4-5` (fastest, cheapest)

## Browser
Browse MCP is configured globally (`~/.claude.json`). Use named sessions with scoped allowlists. See AGENTS.md browse rules.

## Key paths
- Config: `~/.claude/settings.json`, `~/.claude.json`
- Shell helpers: `~/.zshrc` (claude-cheap, claude-prod)
- Full instructions: `AGENTS.md`
