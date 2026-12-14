# ISR MVP operating modes

Author decision recorded 14 December 2026. This document defines the two operating modes and the current sandbox-first scope.

| | Normal | Sandbox |
|---|---|---|
| Starting data | Empty at first use. Users create their own data and build history through the app. | 9,150 connected synthetic profiles with existing history. An authenticated visitor adopts an available synthetic profile. |
| Application behavior | The shared ISR logic and processes. | The same ISR logic and processes, operating on sandbox data. |
| Data boundary | Dedicated database and deployment configuration. | Separate dedicated database and deployment configuration. |
| Geography | Google Maps, through the official API when normal mode is implemented. | The local `image/bilim.jpg` map, which depicts fictional Bilim. Andim is a fictional city outside that image. |

The database boundary applies to profiles, relations, history, issues, messages, votes, tasks, analysis, data exports and caches. A normal-mode account has no path to sandbox data through the app, and sandbox activity never enters normal-mode data or results. A missing or invalid deployment configuration fails closed. Sharing code does not share records.

## Sandbox access and attribution

Anyone with a Google account can sign in to the sandbox and adopt an available synthetic profile. The app reserves that profile to the authenticated visitor during the adoption. Other visitors cannot adopt it during that time. Releasing the profile or ending the adoption lets someone else adopt it. Adoption changes who may act as the profile. The profile keeps its established relationships and history.

Persist visitor updates to the sandbox database. Record both the adopted synthetic profile and the authenticated visitor responsible for each change. The visitor's real Google account display name must be available for authorized filtering, analysis and deletion. The synthetic identity remains the one shown to ordinary sandbox participants. The real-account identifier and name belong in the restricted audit view. The server establishes identity from the authenticated account. A visitor cannot supply or edit their audit identity through the browser.

The sandbox owner can locate visitor changes by account or name, review the affected records, and remove selected visitor changes while preserving the seeded history and changes made by other visitors. Analysis exports can filter by visitor. The account identifier distinguishes people who share a display name and preserves attribution across a later rename.

## Fictional geography

The sandbox treats Andim and Bilim as fictional places. Bilim's interactive map, if displayed, uses the supplied image. Andim remains selectable as a fictional location outside the visible map. The UI must identify it as outside that map and avoid placing it at a guessed point within Bilim. Sandbox map and place lookup use fictional locations. Normal mode uses real geography and its Google Maps provider.

## Implementation scope

Current work is sandbox only. The normal-mode row records the future design. See the [D2 sandbox implementation plan](../specs/tasks/D2-sandbox-access.md) for the order of changes and acceptance checks.
