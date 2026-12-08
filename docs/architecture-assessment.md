# Dhoop architecture assessment and roadmap

## Current architecture

Dhoop is a pnpm monorepo with four relevant layers:

- `packages/schema`: the canonical Zod-validated project tree, component definitions, style schema, API bindings, themes, blocks, and tree utilities.
- `packages/renderer`: the React Native Web preview renderer and selection integration.
- `packages/codegen`: React Native/Expo source generation from the same project tree.
- `web`: the visual editor, Zustand state store, canvas, screens/layers/palette panels, design/data/code/JSON panels, cloud persistence, and APK build UI.
- `api`: authenticated project/version persistence, validation, API runtime proxy behavior, and the GitHub Actions APK dispatch pipeline.

The editor already has structural operations, drag-and-drop, selection, screen management, component property editing, API request configuration, API bindings/visibility conditions, JSON/code views, cloud revisions, and undo/redo. Code generation and preview both consume the same `Project` tree. APK builds are isolated through the dedicated GitHub Actions runner and one-time source transfer.

## Current feature inventory

| Area | Existing support | Status |
|---|---|---|
| Project tree | Screens, recursive nodes, typed component props, styles, IDs | Working |
| Components | View, Text, Button, TextInput, Image, ScrollView, Pressable, Switch, FlatList, SectionList, Alert, ActivityIndicator, Modal | Working through registry |
| Design | React Native-compatible style subset, theme-aware preview/codegen, device viewport controls | Working, limited inspector breadth |
| Logic | Navigation through button/pressable props; API screen-load and press triggers; API visibility conditions | Partial |
| Data | API request editor, response inspection, bindings for Text/Image/FlatList | Partial |
| Navigation | Multiple screens and basic screen switching in generated code | Partial |
| Code | Generated code and JSON panels | Working; synchronization boundary is read-only generated output |
| Persistence | Cloud save/load, revisions, snapshots, restore, ownership checks | Working |
| Builds | Debug/release editor builds, workflow dispatch, logs, one-time authenticated download | Working; live acceptance depends on deployment configuration |
| Testing | Schema, renderer, codegen, editor, API, and runner tests | Working baseline |

## Technical gaps

1. The project model previously centered on screens, theme, and API requests. Design tokens, variables, navigation configuration, assets, and custom-code boundaries were not first-class fields.
2. The API persistence DTOs and Mongoose project/version schemas currently persist only screens, theme, and API requests. New IR fields therefore need a coordinated backend persistence update before cloud round-tripping can preserve them.
3. The component registry has core validation/defaults but not yet a complete category/icon/description/platform/preview/codegen contract.
4. The inspector is organized around design/data panels rather than the requested contextual Design/Layout/Actions/Conditions/Data/Animation/Advanced tabs.
5. There is no typed visual workflow graph or safe workflow execution runtime yet.
6. Generated code is intentionally read-only. A custom-code synchronization contract and dependency manager are not yet implemented.
7. API credentials need a server-side secret/proxy model before private credentials can be exposed to generated apps.
8. Responsive and platform-specific overrides are not yet represented as a full style variant model.

## Foundation milestone implemented in this cycle

The shared schema now defines and validates optional, backward-compatible IR fields for:

- project metadata: app version, version code, Android package name, description;
- design tokens: colors, spacing, radii, and typography;
- typed project variables with app/user/persistent/temporary scopes;
- navigation mode, routes, protected-route flags, and deep links;
- asset descriptors;
- controlled custom component/action source and dependency declarations.

`parseProject` normalizes legacy projects that omit these fields into a complete `NormalizedProject`. Referential integrity checks reject duplicate variables and navigation routes that target missing screens. Existing Project literals remain source-compatible, and the renderer/code generator continue to consume the existing tree unchanged.

## Proposed target architecture

```text
Visual editor ─┐
Code/AI editor ├──> Project IR (schema + migrations + history) ──> validation
Import/export ─┘                  │                                  │
                                  ├──> preview renderer              ├──> diagnostics
                                  ├──> React Native generator        └──> APK build source
                                  └──> cloud persistence/versioning
```

The IR should remain the only mutable source of truth. Editors may expose different views, but every accepted edit must become a typed IR operation. Custom code should be represented as an explicit boundary (`customCode`) rather than implicitly reverse-engineered into visual nodes.

## Schema and persistence changes still required

The next backend task is to add the new IR fields to:

- `api/src/projects/dto/save-project-data.dto.ts` and response DTOs;
- the Project and ProjectVersion Mongoose schemas;
- project create/save/duplicate/restore/snapshot mapping;
- backend structural validation limits for token maps, variables, assets, and custom code;
- frontend cloud save/load payloads.

These changes should be made together so a project can be saved, restored, duplicated, and built without dropping the new fields.

## Roadmap

### Milestone 1 — Foundation completion

Complete backend persistence for the new IR fields, add explicit migration helpers for older stored documents, add a registry contract for categories and platform support, and expose project validation diagnostics in the editor.

### Milestone 2 — Design Studio

Add reusable component definitions, searchable palette metadata, contextual inspector tabs, token editing, responsive variants, safe-area controls, and theme/token bindings.

### Milestone 3 — Logic Studio

Introduce typed event/action/condition/expression schemas, a node graph model, cycle/depth/iteration safeguards, preview execution, and generated React Native runtime support.

### Milestone 4 — Data Studio

Add data models, state scopes, API environments, response mapping, loading/error states, server-side secret handling, and connector contracts.

### Milestone 5 — Navigation and animation

Move navigation into the IR graph, add route parameters/deep links/protected routes, animation contracts, gesture metadata, and supported-library dependency generation.

### Milestone 6 — Code Studio

Add generated/custom/synchronized code states, import/dependency visibility, formatting and diagnostics, conflict-safe edits, and export.

### Milestone 7 — Testing and production

Add visual workflow traces, preview diagnostics, generated-project validation, APK regression tests, performance instrumentation, and large-project safeguards.

## Risks and safeguards

- **Compatibility:** keep old schema versions readable and migrate at the parse boundary; do not change the working renderer/codegen contract without fixtures.
- **Data loss:** update cloud payloads and snapshot persistence before enabling UI controls that write new fields.
- **Security:** never place private API credentials or signing material in frontend project data or APK source.
- **Generated app failures:** every new component/action must have both preview and codegen contracts, with a validation error when either is missing.
- **Performance:** debounce autosave, use immutable structural edits, and avoid rendering non-visible inspector panels.
- **Scope:** implement one complete vertical slice per milestone instead of adding static controls for unsupported behavior.
