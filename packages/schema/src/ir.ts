import { z } from 'zod';
import { nodeSchema } from './node';

const identifier = z.string().min(1).max(100).regex(/^[A-Za-z][A-Za-z0-9_-]*$/);
const safeName = z.string().min(1).max(100);

export const projectMetadataSchema = z.object({
  description: z.string().max(500).default(''),
  versionName: z.string().min(1).max(30).default('1.0.0'),
  versionCode: z.number().int().positive().default(1),
  packageName: z.string().min(1).max(200).regex(/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/).default('com.dhoop.app'),
  displayMode: z.enum(['safe-area', 'fullscreen', 'compact']).optional(),
  appIconUri: z.string().max(1_500_000).optional(),
  adaptiveIconBgColor: z.string().max(30).optional(),
  notificationIconUri: z.string().max(1_500_000).optional(),
  notificationColor: z.string().max(30).optional(),
  splashImageUri: z.string().max(1_500_000).optional(),
  splashBgColor: z.string().max(30).optional(),
  splashResizeMode: z.enum(['contain', 'cover', 'native']).optional(),
  orientation: z.enum(['portrait', 'landscape', 'default']).optional(),
  scheme: z.string().max(100).optional(),
  androidPermissions: z.array(z.string().min(1).max(120)).max(50).optional(),
}).strict();

export const designTokensSchema = z.object({
  colors: z.record(identifier, z.string().min(1).max(100)).default({}),
  spacing: z.record(identifier, z.number().nonnegative()).default({}),
  radii: z.record(identifier, z.number().nonnegative()).default({}),
  typography: z.record(identifier, z.object({
    fontSize: z.number().positive().optional(),
    lineHeight: z.number().positive().optional(),
    fontWeight: z.enum(['normal', 'bold', '100', '200', '300', '400', '500', '600', '700', '800', '900']).optional(),
  }).strict()).default({}),
}).strict();

export const projectVariableSchema = z.object({
  id: identifier,
  name: safeName,
  scope: z.enum(['app', 'user', 'persistent', 'temporary']),
  valueType: z.enum(['string', 'number', 'boolean', 'object', 'array', 'null']),
  initialValue: z.unknown(),
}).strict();

export const navigationRouteSchema = z.object({
  screenId: identifier,
  path: z.string().min(1).max(200).optional(),
  protected: z.boolean().default(false),
}).strict();

export const navigationSchema = z.object({
  mode: z.enum(['stack', 'tabs', 'drawer', 'modal']).default('stack'),
  initialScreenId: identifier.optional(),
  routes: z.array(navigationRouteSchema).default([]),
  deepLinks: z.record(identifier, z.string().min(1).max(300)).default({}),
}).strict();

export const assetSchema = z.object({
  id: identifier,
  name: safeName,
  kind: z.enum(['image', 'icon', 'font', 'audio', 'video', 'lottie']),
  uri: z.string().min(1).max(2048),
}).strict();

export const customCodeSchema = z.object({
  components: z.record(identifier, z.string().max(100_000)).default({}),
  actions: z.record(identifier, z.string().max(100_000)).default({}),
  dependencies: z.record(z.string().min(1).max(200), z.string().min(1).max(100)).default({}),
}).strict();

export const baasConnectorSchema = z.object({
  id: identifier,
  name: safeName,
  provider: z.enum(['rest', 'supabase', 'firebase']),
  baseUrl: z.string().max(500).default(''),
  authEnabled: z.boolean().default(false),
  loginScreenId: identifier.optional(),
}).strict();

export const componentSymbolSchema = z.object({
  id: identifier,
  name: safeName,
  root: nodeSchema,
}).strict();

export type ProjectMetadata = z.infer<typeof projectMetadataSchema>;
export type DesignTokens = z.infer<typeof designTokensSchema>;
export type ProjectVariable = z.infer<typeof projectVariableSchema>;
export type NavigationRoute = z.infer<typeof navigationRouteSchema>;
export type NavigationConfig = z.infer<typeof navigationSchema>;
export type ProjectAsset = z.infer<typeof assetSchema>;
export type CustomCode = z.infer<typeof customCodeSchema>;
export type BaasConnector = z.infer<typeof baasConnectorSchema>;
export type ComponentSymbol = z.infer<typeof componentSymbolSchema>;

export const defaultProjectIr = {
  metadata: projectMetadataSchema.parse({}),
  designTokens: designTokensSchema.parse({}),
  variables: [],
  navigation: navigationSchema.parse({}),
  assets: [],
  customCode: customCodeSchema.parse({}),
};
