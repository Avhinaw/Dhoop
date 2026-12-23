import { z } from 'zod';

const logicConditionOperatorSchema = z.enum([
  'equals', 'notEquals', 'contains', 'greaterThan', 'lessThan',
  'isEmpty', 'isNotEmpty', 'exists', 'notExists',
]);
const logicConditionSchema = z.object({
  requestId: z.string().min(1).optional(),
  path: z.string().optional(),
  variableId: z.string().min(1).optional(),
  inputNodeId: z.string().min(1).optional(),
  operator: logicConditionOperatorSchema,
  value: z.string().optional(),
}).strict();
type LogicCondition = z.infer<typeof logicConditionSchema>;

export const logicTriggerSchema = z.enum([
  'onPress',
  'onDoublePress',
  'onLongPress',
  'onLoad',
  'onChange',
  'onFocus',
  'onSubmit',
  'onAppLaunch',
  'onItemSelect',
  'onApiResponse',
  'onTimer',
  'onNotification',
  'onVariableChange',
  'onNavigate',
  'onVisibilityChange',
  'onPermissionChange',
  'onNetworkChange',
]);
export type LogicTrigger = z.infer<typeof logicTriggerSchema>;

export const logicActionTypeSchema = z.enum([
  'navigate',
  'apiRequest',
  'setVariable',
  'createVariable',
  'getVariable',
  'updateVariable',
  'deleteVariable',
  'toggleVariable',
  'incrementVariable',
  'decrementVariable',
  'appendToArray',
  'removeFromArray',
  'getObjectProperty',
  'setObjectProperty',
  'showMessage',
  'wait',
  'setVisibility',
  'setStyle',
  'goBack',
  'openUrl',
  'dataOp',
  'loop',
]);
export type LogicActionType = z.infer<typeof logicActionTypeSchema>;

export const logicActionSchema = z.object({
  id: z.string().min(1),
  type: logicActionTypeSchema,
  trigger: logicTriggerSchema.default('onPress'),
  screenId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  variableId: z.string().min(1).optional(),
  value: z.unknown().optional(),
  message: z.string().max(500).optional(),
  delayMs: z.number().min(0).max(60_000).optional(),
  targetNodeId: z.string().min(1).optional(),
  visible: z.boolean().optional(),
  styleProp: z.string().min(1).optional(),
  url: z.string().max(1000).optional(),
  property: z.string().min(1).optional(),
  targetVariableId: z.string().min(1).optional(),
  operation: z.string().min(1).optional(),
  argument: z.string().optional(),
}).strict();
export type LogicAction = z.infer<typeof logicActionSchema>;

export const conditionalBehaviorSchema = z.object({
  id: z.string().min(1),
  condition: logicConditionSchema,
  actions: z.array(logicActionSchema).min(1),
}).strict();
export type ConditionalBehavior = z.infer<typeof conditionalBehaviorSchema>;

export function actionConditionMatches(condition: LogicCondition, actual: unknown): boolean {
  if (condition.operator === 'exists') return actual !== undefined && actual !== null;
  if (condition.operator === 'notExists') return actual === undefined || actual === null;
  if (condition.operator === 'isEmpty') return actual === undefined || actual === null || actual === '' || (Array.isArray(actual) && actual.length === 0);
  if (condition.operator === 'isNotEmpty') return !actionConditionMatches({ ...condition, operator: 'isEmpty' }, actual);
  const expected = condition.value ?? '';
  if (condition.operator === 'equals') return actual !== undefined && String(actual) === expected;
  if (condition.operator === 'notEquals') return actual !== undefined && String(actual) !== expected;
  if (condition.operator === 'contains') return typeof actual === 'string' ? actual.includes(expected) : Array.isArray(actual) && actual.some((item) => String(item) === expected);
  if (condition.operator === 'greaterThan' || condition.operator === 'lessThan') {
    const actualNumber = typeof actual === 'number' ? actual : Number(actual);
    const expectedNumber = Number(expected);
    if (!Number.isFinite(actualNumber) || !Number.isFinite(expectedNumber)) return false;
    return condition.operator === 'greaterThan' ? actualNumber > expectedNumber : actualNumber < expectedNumber;
  }
  return false;
}
