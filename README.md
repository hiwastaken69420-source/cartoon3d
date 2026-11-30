# cartoon3d: cartoon-3d-short skill (v2)

Private copy of the Claude Code skill used for the animated history shorts ("The Bridge That Fell for a Song",
"The Most Expensive Typo in History").

- `skill/cartoon-3d-short/` is the skill. Start with `SKILL.md`.
- **The narrator voice is locked.** See `skill/cartoon-3d-short/templates/voice/VOICE_LOCK.md`.
- The private reference frames (`references/frames`, `references/sheets`) are deliberately **not** in this repo. They
  come from the original skill install, and this v2 is copied on top of it.

## How cloud sessions get it
The cloud environment's setup script installs the original skill, then copies `skill/cartoon-3d-short/` from this repo
over it whenever a session starts with this repository selected.

## On a PC
Copy `skill/cartoon-3d-short` over `%USERPROFILE%\.claude\skills\cartoon-3d-short` (merge, keep `references/frames`).
