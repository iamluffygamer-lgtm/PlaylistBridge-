# Phase 2.0A · revised home and playback review

[Compare the revised screens](VISUAL_REGRESSION_REPORT.md). This pass covers Home, the composer, compact playback and Now Playing. The library and remaining destinations have no new workflows. Shared theme tokens and player layout apply throughout the application shell.

The composer uses title then artist for unrecognized lines separated by a spaced dash. Provider metadata takes precedence. A single visible YouTube mount occupies a dedicated column on desktop or a reserved bottom area on mobile. Stopping removes the frame. A lookup failure provides an external search link. Color fields activate only during playback.

Local checks include the static build, browser.py, integration.py, foundation.py, checkpoint.py verify and review.py. Review uses synthetic media, fresh Chromium profiles and a loopback server. Physical devices, live embeds, Safari, Firefox and remote artwork behavior still need review. No deployment or push.

## Earlier checkpoint · rejected

Review the [screenshots](VISUAL_REGRESSION_REPORT.md), [audit](UX_AUDIT.md), [design system](DESIGN_SYSTEM.md), [navigation](INFORMATION_ARCHITECTURE.md), [feature map](FEATURE_LOCATION_MAP.md), [expert walkthrough](USABILITY_WALKTHROUGH.md) and [measurements](PERFORMANCE_REPORT.md).

Home opens on the converter with clipboard paste and plain-text import. The library keeps covers, search and folders in reach. Management, recommendations, transfer tools and per-song editing use disclosure controls. Atmosphere keeps the embedded player mounted and provides adaptive lighting, queue access, keyboard seeking, likes, volume and optional fullscreen. Appearance choices stay on this device. No backend, permission model, account or production deployment changes.

## Verification

- npm run build prepared 63 public assets. Node suites functions, music, publishing, catalog, relationships, hybrid and evaluate exited successfully.
- Chromium browser.py, foundation.py and integration.py passed conversion, local storage, playback doubles, restore, editing, migration, folders, history, conflicts, provider failure and offline shell checks.
- The disposable Firestore run passed rules, API, intelligence and both browser suites, including two-device sharing, interrupted publication, key rotation, graph UI and withdrawal. Production processing remains untouched.
- checkpoint.py after captured five sizes in both themes. The additional verify run passed both landscape themes, including seek, Like, shuffle and embed bounds. The final landscape run covers the player thumbnail sanitization fix. The entire emulator suite was not repeated after that final client-only fix.
- Keyboard focus, native appearance dialog dismissal, reduced motion CSS and labeled controls received targeted review. No formal WCAG certification or assistive technology testing.

## Approval boundary

This checkpoint stops before a site-wide navigation or design rollout. Shared theme primitives may affect other views in the same document. Dedicated Search, Discover, Community, public pages and settings architecture remain for later review. No new queue editing, repeat mode or independent minimal mode was added. Provider restrictions and actual fullscreen and volume support vary. Live playback, real remote artwork, Safari, Firefox, installed mobile PWA behavior and physical-device performance still require validation. Legacy route tests ran, without a full SEO crawl. All commits remain local on v3.
