# Quick insertion verification

Verified on 2026-12-07 against upstream `e6b487318341ab7147468e0dd6913df0626254b5`, using macOS, SiYuan 3.8.12 kernel and its actual desktop web editor in an isolated workspace. Only synthetic acceptance notes were used. Plugin identity, minimum version (3.8.7), dependencies and version remain unchanged.

## Automated checks

- `pnpm test`: 19 passing tests, including old-setting defaults, stable favorite IDs, visibility and ordering, menu escaping, native visibility restoration, lifecycle cleanup with a pending save, and fresh settings reads before commands.
- `pnpm exec tsc --noEmit`: passes. Narrowly corrected existing optional Lute typing and the no-document menu-host branch.
- `pnpm run build`: passes with the existing two webpack size warnings; produces `package.zip`.
- Existing manifest test corrected to match the already published 3.8.7 minimum instead of stale 3.8.2.

## Actual editor operations

| Path | Observed result |
| --- | --- |
| Native slash menu | Full non-callout menu remains. Hiding the plugin's original types leaves the selected Chinese custom type; no forced five defaults or duplicate entries. |
| Chinese search | Created 我的笔记, searched configured 批注 keyword, pressed Enter; native `NodeCallout`, correct subtype, body focus and text entry. |
| Favorite command | Registered once in native Keymap with no default hotkey. Bound a test shortcut; one invocation inserts below unchanged original text. |
| Target changes | Disabled target warns without insertion. Rename keeps stable target. Delete keeps existing note blocks. Switching favorite works without rebinding. |
| Empty paragraph | Shortcut reuses the empty paragraph without an extra sibling; subsequent typing enters the callout body and the original paragraph is unchanged. |
| Selected text | Selection spanning original paragraphs is retained; insertion does not replace it. |
| Native transactions | Undo removes the whole newly inserted callout; redo restores it. Refresh/reopen preserves text, subtypes and settings. |
| Multiple documents | Insertion changes only the focused document. Quote and list nesting preserve existing text. |
| Multiple frontends | Changing favorite in another frontend from Note to Caution is read by the existing shortcut without rebinding or reloading the first frontend. |
| Read-only | Locked document rejects insertion; unlocked document accepts it. |
| Lifecycle | Disable restores native entry visibility from the generated profile to the original full profile. Re-enable retains the favorite and hotkey without duplicate insertion. Reloaded settings and command work without console errors. |
| Existing interactions | Quote `[` completion to Tip, native title editing, icon-menu type change, fold and unfold all operate on real editor blocks. |

## Limits and follow-up coverage

Windows/Linux desktop, native Electron windows, mobile UI, physical Chinese IME composition, another plugin's live slash entries, every appearance preset and destructive history cleanup have not been manually exercised. Existing separate-settings/publish lifecycle tests pass; that is not a claim of full device/UI regression coverage. SiYuan 3.8.7 source/API was checked, but the actual runtime here was 3.8.12.

The plugin uses `protyleSlash`, one stable `addCommand`, native Lute conversion and editor block insertion. Custom entries do not replace the native menu. Built-in visibility uses the supported entry-visibility configuration API, changes only the five callout keys, and conditionally restores its own overrides. Hosts without that API show a limitation message. No kernel edits or new dependencies/services are required.

## Reproduce and recover

Use a disposable SiYuan workspace. Build using the existing commands in README, install `package.zip` through Bazaar's local-package installer, and enable the plugin. Configure types and the favorite in plugin settings; bind the command in SiYuan Keymap. Exercise the paths above and inspect actual saved blocks after reload.

To roll back, disable the candidate first so it restores its native menu overrides, then reinstall the previous official version using Bazaar. Keep the plugin settings when reinstalling; callouts remain native note blocks. Reverting plugin code does not delete newly created note content. If a crashed host could not finish menu recovery, re-enable and then disable the candidate before replacing it, or select the original entry-visibility profile in SiYuan settings.
