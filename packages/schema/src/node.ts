import { z } from 'zod';
import { styleSchema, type NodeStyle } from './style';
import { conditionalBehaviorSchema, logicActionSchema, type ConditionalBehavior, type LogicAction } from './logic';

export const apiDataBindingSchema = z.object({
  requestId: z.string().min(1),
  path: z.string(),
}).strict();

export type ApiDataBinding = z.infer<typeof apiDataBindingSchema>;

export const apiConditionOperatorSchema = z.enum([
  'equals',
  'notEquals',
  'contains',
  'greaterThan',
  'lessThan',
  'isEmpty',
  'isNotEmpty',
  'exists',
  'notExists',
]);

export const apiVisibilityConditionSchema = z.object({
  requestId: z.string().min(1).optional(),
  path: z.string().optional(),
  variableId: z.string().min(1).optional(),
  inputNodeId: z.string().min(1).optional(),
  operator: apiConditionOperatorSchema,
  value: z.string().optional(),
}).strict();

export type ApiVisibilityCondition = z.infer<typeof apiVisibilityConditionSchema>;

export const animationSchema = z.object({
  preset: z.enum(['none', 'fade', 'slide', 'scale', 'rotate', 'spring']).default('none'),
  trigger: z.enum(['onLoad', 'onPress', 'onFocus', 'onVisible']).default('onLoad'),
  duration: z.number().int().min(0).max(10_000).default(300),
  delay: z.number().int().min(0).max(10_000).default(0),
  repeat: z.number().int().min(0).max(100).default(0),
  easing: z.enum(['linear', 'easeIn', 'easeOut', 'easeInOut']).default('easeOut'),
}).strict();

export type NodeAnimation = z.infer<typeof animationSchema>;

export function evaluateApiCondition(condition: ApiVisibilityCondition, actual: unknown): boolean {
  if (condition.operator === 'exists') return actual !== undefined && actual !== null;
  if (condition.operator === 'notExists') return actual === undefined || actual === null;
  if (condition.operator === 'isEmpty') {
    return actual === undefined || actual === null || actual === '' || (Array.isArray(actual) && actual.length === 0);
  }
  if (condition.operator === 'isNotEmpty') return !evaluateApiCondition({ ...condition, operator: 'isEmpty' }, actual);

  const expected = condition.value ?? '';
  if (condition.operator === 'equals') return actual !== undefined && String(actual) === expected;
  if (condition.operator === 'notEquals') return actual !== undefined && String(actual) !== expected;
  if (condition.operator === 'contains') {
    if (typeof actual === 'string') return actual.includes(expected);
    if (Array.isArray(actual)) return actual.some((item) => String(item) === expected);
    return false;
  }
  if (condition.operator === 'greaterThan' || condition.operator === 'lessThan') {
    const actualNumber = typeof actual === 'number' ? actual : Number(actual);
    const expectedNumber = Number(expected);
    if (!Number.isFinite(actualNumber) || !Number.isFinite(expectedNumber)) return false;
    return condition.operator === 'greaterThan' ? actualNumber > expectedNumber : actualNumber < expectedNumber;
  }
  return false;
}

export const responsiveStylesSchema = z.object({
  tablet: styleSchema.optional(),
  ios: styleSchema.optional(),
  android: styleSchema.optional(),
  web: styleSchema.optional(),
}).strict();
export type ResponsiveStyles = z.infer<typeof responsiveStylesSchema>;

export interface Node {
  id: string;
  type: string;
  props: Record<string, unknown>;
  style: NodeStyle;
  responsiveStyles?: ResponsiveStyles;
  children: Node[];
  bindings?: Record<string, ApiDataBinding>;
  visibilityCondition?: ApiVisibilityCondition;
  animation?: NodeAnimation;
  actions?: LogicAction[];
  conditionalBehaviors?: ConditionalBehavior[];
}

/**
 * Structural check only. Whether `type` exists and whether `props` fit that
 * type is checked against the registry in project.ts, which keeps this file
 * free of registry imports.
 */
export const nodeSchema: z.ZodType<Node> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    type: z.string().min(1),
    props: z.record(z.string(), z.unknown()),
    style: styleSchema,
    responsiveStyles: responsiveStylesSchema.optional(),
    children: z.array(nodeSchema),
    bindings: z.record(z.string(), apiDataBindingSchema).optional(),
    visibilityCondition: apiVisibilityConditionSchema.optional(),
    animation: animationSchema.optional(),
    actions: z.array(logicActionSchema).optional(),
    conditionalBehaviors: z.array(conditionalBehaviorSchema).optional(),
  }),
);
