# cartoon3d: Claude Code skills for animated shorts

Private copy of the Claude Code skill used for the animated history shorts ("The Bridge That Fell for a Song",
"The Most Expensive Typo in History").

- `skill/cartoon-3d-short/` - the cartoon 3D story-short skill (v2). Start with its `SKILL.md`.
- `skill/roblox-in-this-town/` - third-party skill for narrated Roblox story shorts ("In this town, ..."),
  from https://github.com/laSenu/roblox-in-this-town at commit b135266, MIT licence (see its `LICENSE`). Unmodified.
- **The narrator voice is locked.** See `skill/cartoon-3d-short/templates/voice/VOICE_LOCK.md`.
- The private reference frames (`references/frames`, `references/sheets`) are deliberately **not** in this repo. They
  come from the original skill install, and this v2 is copied on top of it.

## How cloud sessions get it
The cloud environment's setup script installs the original cartoon skill, then copies every folder under `skill/` from
this repo into `~/.claude/skills/` whenever a session starts with this repository selected.

## On a PC
Copy `skill/cartoon-3d-short` over `%USERPROFILE%\.claude\skills\cartoon-3d-short` (merge, keep `references/frames`).
