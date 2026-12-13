# Dhoop: Phase-Wise Roadmap to a Full-Fledged App Creator

## Current Baseline (Already Implemented)
- **Shared Schema (`@dhoop/schema`)**: Zod-validated `Project` IR (`screens`, `theme`, `apiRequests`, `flow`, `metadata`, `designTokens`, `variables`, `navigation`, `assets`, `customCode`), 20 components (`View`, `Text`, `Button`, `TextInput`, `Image`, `ScrollView`, `Pressable`, `Switch`, `FlatList`, `SectionList`, `Alert`, `ActivityIndicator`, `Modal`, `LinearGradient`, `Card`, `Badge`, `Avatar`, `Divider`, `ProgressBar`, `Icon`), prebuilt `blocks`, and `backgroundGradientStart` / `backgroundGradientEnd` / `backgroundGradientDirection` style properties.
- **Preview Renderer (`@dhoop/renderer`)**: React Native Web `NodeRenderer` with selection integration, API data bindings, visibility conditions, and CSS linear gradients.
- **Code Generation (`@dhoop/codegen`)**: Single-file `generateExpoApp` and multi-file `generateExpoProject` (`App.tsx`, `src/screens/*.tsx`, `src/services/api.ts`, `src/theme/tokens.ts`, `src/custom/*`, `package.json`, `app.json`, `tsconfig.json`, `babel.config.js`).
- **Web Editor (`@dhoop/web`)**: Drag-and-drop canvas, inline text editing, undo/redo, device viewport presets, `DesignPanel` (with gradient presets), `ContextualInspector`, `DataPanel` (API tester & drag-binding), `CodePanel` (multi-file viewer + ZIP export), `Templates` (including the 12-screen **ShopWave** app theme), `CloudPanel`, and `BuildPanel`.
- **Backend (`dhoop-api`)**: Auth, project/version persistence (including all IR fields), `GET /api/projects/:id/export`, `GET /api/projects/:id/export/zip`, and GitHub Actions Android APK builds.

---

## Phase 1: Interactive Play Mode & Editor Reliability
**Goal:** Let users test their multi-screen app like a real user directly in the browser and catch errors before building.

- **Dedicated Play / Preview Mode** (`web/src/editor/TopBar.tsx`, `Canvas.tsx`):
  - Add an **Edit / Play** toggle that disables selection outlines, drag handles, and double-click text editing.
  - Enable interactive `TextInput` typing, `Switch` toggling, `Modal` open/close, `ScrollView` scrolling, and full `navigateTo` / `onPress` execution.
- **Project Validation & Diagnostics Drawer** (`web/src/editor/`):
  - Surface `parseProject` and referential-integrity issues (broken `navigateTo` targets, missing API request bindings, invalid package names) in a live status bar / problems panel.
- **Codebase Cleanup**:
  - Remove the unreferenced duplicate `web/editor/` directory (43 files) since `web/tsconfig.json` and `web/src/main.tsx` exclusively use `web/src/editor/`.

---

## Phase 2: Real Navigation, State & Animations (Close the IR Gap)
**Goal:** Wire the IR fields already persisted by `api` into `@dhoop/renderer` and `@dhoop/codegen` so generated apps behave identically to the design.

- **Real Navigation (`project.navigation`)** (`packages/codegen`, `packages/renderer`):
  - Replace the basic `useState` `switch (screenId)` in `generateExpoApp` / `generateExpoProject` with React Navigation (`@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`, `@react-navigation/drawer`) based on `navigation.mode`.
  - Support `routes[].path`, `routes[].protected` guards, and `deepLinks` linking config.
- **Typed Variables & Persistent State (`project.variables`)** (`packages/codegen`, `web/src/editor/canvas/Canvas.tsx`):
  - Separate `variables` from `inputValues` in runtime state.
  - Initialize `app`, `user`, `temporary`, and `persistent` variables (generating `@react-native-async-storage/async-storage` persistence for `persistent` variables).
- **Animations (`node.animation`)** (`packages/renderer`, `packages/codegen`):
  - Execute `fade`, `slide`, `scale`, `rotate`, and `spring` presets (`duration`, `delay`, `repeat`, `easing`, `trigger`) in `NodeRenderer` and React Native (`Animated` / `react-native-reanimated`).
- **Design Token Resolution (`project.designTokens`)**:
  - Allow style fields and `DesignPanel` controls to bind to token keys (e.g. colors, spacing, radii, typography) and resolve them in both `NodeRenderer` and `codegen`.

---

## Phase 3: Complete Visual Logic, Assets & Visual IR Editors
**Goal:** Eliminate raw JSON editing and make visual logic and media management intuitive.

- **Complete `FlowBuilder` Compilation & Runtime** (`web/src/editor/FlowBuilder.tsx`):
  - Support `Pressable` and all triggers (`onLoad`, `onChange`, `onFocus`, `onSubmit`), not just `Button` `onPress`.
  - Implement full compilation and runtime for `If/Else` branching, `Set variable`, `Show/Hide element`, and `Wait/Delay` blocks.
- **Asset Manager (`project.assets`)** (`api`, `web`):
  - Add cloud object storage upload (S3 / Cloudflare R2) for images, icons, custom fonts, and Lottie files.
  - Add an asset picker in `Image`, `Avatar`, and `app.json` icon/splash settings, and bundle assets into `assets/` during multi-file Expo export.
- **Visual Editors for `FoundationPanel`** (`web/src/editor/panels/FoundationPanel.tsx`):
  - Replace raw JSON `<textarea>` inputs with dedicated UIs:
    - Design Token & Theme Studio (color swatches, spacing/radius scales, typography)
    - Variables & State Table
    - Navigation Route & Tab Bar Configurator
    - Monaco / CodeMirror editor for `customCode` with TypeScript diagnostics

---

## Phase 4: Production Backend, Auth & Reusable Components
**Goal:** Enable real-world apps with private APIs, user accounts, and scalable UI reuse.

- **API Secrets & Proxy** (`api`, `web/src/editor/panels/DataPanel.tsx`):
  - Store private API keys/headers server-side per project environment (`dev` / `prod`) instead of embedding secrets in client JSON or APK source.
  - Provide an authenticated runtime proxy for preview and build-time env injection.
- **App Auth & BaaS Connectors**:
  - Add prebuilt auth/data connectors (REST Auth, Supabase, Firebase) and bind them to `navigation.routes[].protected`.
- **Reusable Custom Components (Symbols)** (`@dhoop/schema`, `web`):
  - Allow saving any node subtree as a reusable component with overridable props across screens.
- **Responsive & Platform Overrides**:
  - Extend `styleSchema` with optional `tablet` / `ios` / `android` / `web` overrides tied to `ViewportControls`.

---

## Phase 5: Multi-Platform Publishing & SaaS Workspace
**Goal:** Turn Dhoop into a complete end-to-end app creation and publishing platform.

- **Multi-Platform Builds & Instant Device Preview** (`api/src/builds`, `web/src/editor/BuildPanel.tsx`):
  - Add **Web Publishing** (one-click static `react-native-web` / Expo web deploy).
  - Add **Android AAB** (Play Store) and **iOS** (EAS / TestFlight) build targets.
  - Add **Expo Go QR Code** preview for instant testing on physical devices.
- **Workspace Dashboard & Collaboration** (`web`):
  - Add top-level routes (`/projects`, `/templates`, `/builds`, `/settings`) instead of modal-only project management.
  - Support project sharing, template publishing, and more 10–12+ screen starter themes (e.g., Fitness, Food Delivery, Social, SaaS Dashboard).
