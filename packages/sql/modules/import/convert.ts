/* eslint-disable @typescript-eslint/no-redundant-type-constituents, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */

import type { Conv, FuncArgsObj, Meta, OperatorObj, FuncWithArgsObj, OutLogic, ValueObj } from "./types";
import {
  Config, JsonRule, JsonGroup, JsonSwitchGroup, JsonCaseGroup, CaseGroupProperties, FieldConfigExt,
  BaseWidget, Utils, ValueSource, RuleProperties, SqlImportFunc, JsonAnyRule,
  FuncArg,
  Func,
  FuncValue,
  Field,
  JsonRuleGroup,
  ValidationError,
  JsonTree,
  ImmutableTree,
} from "@react-awesome-query-builder/core";
import { getLogicDescr } from "./ast";
import { SqlPrimitiveTypes } from "./conv";
import { getChangedNumberError } from "./numbers";
import { ValueExpr } from "node-sql-parser";


export const convertToTree = (
  logic: OutLogic | undefined, conv: Conv, config: Config, meta: Meta, parentLogic?: OutLogic, returnGroup = false
): JsonRule | JsonGroup | JsonRuleGroup | JsonSwitchGroup | JsonCaseGroup | undefined => {
  if (!logic) return undefined;

  let res;
  if (logic.operator) {
    res = convertOp(logic, conv, config, meta, parentLogic);
  } else if (logic.conj) {
    res = convertConj(logic, conv, config, meta, parentLogic);
  } else if (logic.ternaryChildren) {
    res = convertTernary(logic, conv, config, meta, parentLogic);
  } else if (logic.func) {
    // try to use `sqlImport` in operator definitions
    res = convertOp(logic, conv, config, meta, parentLogic);
  } else {
    meta.errors.push(`Unexpected logic: ${getLogicDescr(logic)}`);
  }

  if (res?.type === "group") {
    res = groupToMaybeRuleGroup(res, config);
  }

  // tip: rule can't have `not`, so should be wrapped in group. Groups already have own `not`
  const needWrapWithNot = res?.type === "rule" && !!logic.not;
  if (res && (needWrapWithNot || returnGroup && res.type != "group" && res.type != "switch_group")) {
    res = wrapInDefaultConj(res as JsonAnyRule, config, needWrapWithNot);
  }

  return res;
};

const convertTernary = (logic: OutLogic, conv: Conv, config: Config, meta: Meta, parentLogic?: OutLogic): JsonSwitchGroup | undefined => {
  const { ternaryChildren } = logic;
  const cases = (ternaryChildren ?? []).map(([cond, val]) => {
    return buildCase(cond, val, conv, config, meta, logic);
  });
  if (cases.some(c => !c) || meta.errors.length) {
    // tip: Omitting a single case, or a part of its condition, would change the result, so skip the entire expression. Errors are already reported
    return undefined;
  }
  return {
    type: "switch_group",
    children1: cases as JsonCaseGroup[],
  };
};

const buildCase = (cond: OutLogic | undefined, val: OutLogic, conv: Conv, config: Config, meta: Meta, parentLogic?: OutLogic): JsonCaseGroup | undefined => {
  const valProperties = buildCaseValProperties(config, meta, conv, val, parentLogic);

  let caseI: JsonCaseGroup | undefined;
  if (cond) {
    caseI = convertToTree(cond, conv, config, meta, parentLogic, true) as JsonCaseGroup | undefined;
    if (caseI) {
      caseI.type = "case_group";
    }
  } else {
    caseI = {
      type: "case_group",
      properties: {}
    };
  }

  if (!caseI || !valProperties) {
    return undefined;
  }

  caseI.properties = {
    ...caseI.properties,
    ...valProperties,
  };

  return caseI;
};

const buildCaseValProperties = (config: Config, meta: Meta, conv: Conv, val: OutLogic, parentLogic?: OutLogic): CaseGroupProperties | undefined => {
  const caseValueFieldConfig = Utils.ConfigUtils.getFieldConfig(config, "!case_value") as FieldConfigExt;
  const widget = caseValueFieldConfig?.mainWidget!;
  const widgetConfig = config.widgets[widget] as BaseWidget;
  const convVal = convertArg(val, conv, config, meta, parentLogic);
  if (!convVal || isChangedNumber(convVal, meta)) {
    return undefined;
  }
  if (convVal.valueSrc === "value") {
    // @ts-ignore
    convVal.valueType = (widgetConfig.type || caseValueFieldConfig.type || convVal.valueType);
  }
  const valProperties = {
    value: [convVal.value],
    valueSrc: [convVal.valueSrc as ValueSource],
    valueType: [convVal.valueType! as string],
    field: "!case_value",
  };
  const error = validateCaseValue(valProperties, meta);
  if (error) {
    meta.errors.push(error);
    return undefined;
  }
  return valProperties;
};

const convertConj = (logic: OutLogic, conv: Conv, config: Config, meta: Meta, parentLogic?: OutLogic): JsonGroup | undefined => {
  const { conj, children } = logic;
  const conjunction = conv.conjunctions[conj!];
  const convChildren = (children || []).map(a => convertToTree(a, conv, config, meta, logic)).filter(c => !!c) as JsonGroup[];
  if (children?.length && !convChildren.length) {
    // nothing can be converted, errors are already reported
    return undefined;
  }
  const res: JsonGroup = {
    type: "group",
    properties: {
      conjunction,
      not: logic.not,
    },
    children1: convChildren,
  };
  return res;
};

const getCommonGroupField = (fields: string[], config: Config): string | undefined => {
  if (fields.length > 0) {
    const closestGroupFields = fields.map(f => {
      const paths = Utils.ConfigUtils.getFieldParts(f, config);
      const groupFields = paths.filter(path => (Utils.ConfigUtils.getFieldConfig(config, path) as Field)?.type === "!group");
      const closestGroupField = groupFields.reverse()?.[0];
      return closestGroupField;
    }).filter(gf => !!gf);
    const isSameGroupField = Array.from(new Set(closestGroupFields)).length === 1;
    const allFieldsAreInsideGroup = closestGroupFields.length === fields.length;
    if (allFieldsAreInsideGroup && isSameGroupField) {
      return closestGroupFields[0];
    }
  }
  return undefined;
};

const groupToMaybeRuleGroup = (grp: JsonGroup, config: Config): JsonRuleGroup | JsonGroup => {
  const fields = (grp.children1 ?? [])
    .map(ch => {
      // tip: rule with NOT is wrapped in group, see `convertToTree`
      const children = ch.type === "group" ? (ch.children1 as JsonAnyRule[] | undefined) : undefined;
      return children?.length === 1 ? children[0] : ch;
    })
    .filter(ch => ch.type === "rule" || ch.type === "rule_group")
    .map(rule => (rule as JsonRule | JsonRuleGroup).properties?.field)
    .filter(f => !!f) as string[];  
  if (fields?.length === grp.children1?.length) {
    const commonGroupField = getCommonGroupField(fields, config);
    if (commonGroupField) {
      const rgr = grp as any as JsonRuleGroup;
      rgr.type = "rule_group";
      rgr.properties!.field = commonGroupField;
      (rgr.properties as any).fieldSrc = "field";
      if ((Utils.ConfigUtils.getFieldConfig(config, commonGroupField) as { mode?: string } | null)?.mode === "struct") {
        // tip: without mode the group is exported as a filter of an array
        rgr.properties!.mode = "struct";
      }
      return rgr;
    }
  }
  return grp;
};

// Operator should be configured and allowed for the field, otherwise rule will be removed on sanitizing the tree
const canUseOperator = (opKey: string | undefined, field: RuleProperties["field"], config: Config): boolean => {
  if (!opKey || !field || !config.operators[opKey]) return false;
  const fieldConfig = Utils.ConfigUtils.getFieldConfig(config, field) as FieldConfigExt | null;
  return !!fieldConfig?.operators?.includes(opKey);
};

const TYPES_WITHOUT_EMPTY_STRING = ["number", "date", "time", "datetime", "boolean"];

// `COALESCE(field, '') = ''` can be represented only with operator `is_empty` (or reversed one).
// If it's not allowed for the field, validation would silently replace it with `is_null`, which doesn't match an empty string
const resolveEmptyOperator = (
  opKey: string, field: RuleProperties["field"], config: Config, meta: Meta
): { opKey: string, not: boolean } | undefined => {
  const fieldConfig = field ? Utils.ConfigUtils.getFieldConfig(config, field) as FieldConfigExt | null : null;
  if (!["is_empty", "is_not_empty"].includes(opKey) || !fieldConfig) {
    return { opKey, not: false };
  }
  const type = (fieldConfig as unknown as Func).returnType ?? fieldConfig.type;
  if (TYPES_WITHOUT_EMPTY_STRING.includes(type)) {
    opKey = opKey === "is_empty" ? "is_null" : "is_not_null";
  }
  if (canUseOperator(opKey, field, config)) {
    return { opKey, not: false };
  }
  const reversedOp = config.operators[opKey]?.reversedOp;
  if (canUseOperator(reversedOp, field, config)) {
    return { opKey: reversedOp!, not: true };
  }
  meta.errors.push(`Operator ${opKey} is not supported for field ${typeof field === "string" ? field : JSON.stringify(field)}`);
  return undefined;
};

// tip: if there is a function at LHS, use its name in the text
const getValidationErrorText = ({ key, args }: ValidationError): string => {
  const shortArgs = Object.fromEntries(Object.entries(args ?? {}).map(([k, arg]) => {
    const funcKey = ["field", "leftField"].includes(k) ? arg?.get?.("func") as string : undefined;
    return [k, funcKey ? `${funcKey}()` : arg];
  }));
  return Utils.Validation.translateValidation(key, args ? shortArgs : args);
};

// These errors don't explain the reason
const GENERAL_VALIDATION_ERRORS = ["EMPTY_QUERY", "EMPTY_CASE", "INCOMPLETE_LHS", "INCOMPLETE_RHS", "INVALID_VALUE_SRC"];

// Fields, functions and types that can't be used in the rule.
// If there is a field or function in the rule, it should be always an import error, even if setting `showErrorMessage` is on
const UNUSABLE_OPERAND_ERRORS = [
  "NO_CONFIG_FOR_FIELD", "NO_CONFIG_FOR_FIELD_VALUE", "NO_CONFIG_FOR_FUNCTION",
  "CANT_COMPARE_FIELD_WITH_ITSELF", "CANT_COMPARE_FIELD_WITH_FIELD",
  "INCORRECT_FIELD_TYPE", "INCORRECT_FUNCTION_RETURN_TYPE", "UNSUPPORTED_FUNCTION_FOR_FIELD",
  "INCORRECT_VALUE_TYPE", "INCORRECT_VALUE_JS_TYPE",
];

const isUnusableOperandError = ({ key, args }: ValidationError): boolean => (
  UNUSABLE_OPERAND_ERRORS.includes(key) || !!(args?.argErrors as ValidationError[] | undefined)?.some(isUnusableOperandError)
);

// If the list of allowed values has "1", validation silently converts 1 to "1", and vice versa. Also in arguments of functions.
// It can change the result: for a column without a type in SQLite `status = 1` and `status = '1'` match different rows
const getChangedTypeError = (orig: unknown, fixed: unknown): string | undefined => {
  if (orig && fixed && typeof orig === "object" && typeof fixed === "object") {
    for (const key in orig) {
      const error = getChangedTypeError((orig as Record<string, unknown>)[key], (fixed as Record<string, unknown>)[key]);
      if (error) {
        return error;
      }
    }
  } else if (typeof orig === "string" && typeof fixed === "number") {
    return `Value '${orig}' is a string, but in the list of allowed values it's a number`;
  } else if (typeof orig === "number" && typeof fixed === "string") {
    return `Value ${orig} is a number, but in the list of allowed values it's a string`;
  }
  return undefined;
};

// Returns undefined if validation keeps the item as is.
// Otherwise (if the item is removed, or its operand is removed or replaced, eg. with a default value or max allowed value)
//  returns errors that explain the reason (can be empty)
const getValidationErrors = (tree: JsonTree, meta: Meta, hasFieldOrFunc: boolean): string[] | undefined => {
  const origTree = Utils.Import.loadTree(tree);
  // tip: If setting `showErrorMessage` is on, validation doesn't change bad values, user can see errors and fix values
  const { fixedTree, allErrors } = Utils.Validation.sanitizeTree(origTree, meta.validationConfig!, {
    translateErrors: false, includeItemsPositions: false, includeStringifiedItems: false,
  });
  const errors = allErrors.flatMap(item => item.errors);
  const getOperands = (t: ImmutableTree): any[] | undefined => {
    const item = Utils.getTree(t).children1?.[0] as JsonRule | JsonCaseGroup | undefined;
    const { field, value } = (item?.properties ?? {}) as Partial<RuleProperties>;
    return item && [field, ...(value ?? [])].filter(v => (v ?? null) !== null);
  };
  const [origOperands, fixedOperands] = [origTree, fixedTree].map(getOperands);
  const changedTypeError = !errors.length && getChangedTypeError(origOperands, fixedOperands);
  if (changedTypeError) {
    return [changedTypeError];
  }
  const isChanged = origOperands?.length !== fixedOperands?.length
    || !!errors.length && JSON.stringify(origOperands) !== JSON.stringify(fixedOperands);
  if (!isChanged && !(hasFieldOrFunc && errors.some(isUnusableOperandError))) {
    return undefined;
  }
  return errors.filter(({ key }) => !GENERAL_VALIDATION_ERRORS.includes(key)).map(getValidationErrorText);
};

const isFieldOrFunc = (valueSrc?: ValueSource | null): boolean => valueSrc === "field" || valueSrc === "func";

// Validation would silently remove or change a rule with an operator, field, function or constant that can't be used in it.
// Returns text of an error
const validateRule = (rule: JsonRule, meta: Meta): string | undefined => {
  const config = meta.validationConfig!;
  const { field, fieldSrc, operator, value, valueSrc } = rule.properties as RuleProperties;
  // tip: unknown field at LHS is not checked here
  const hasFieldConfig = !!field && !!Utils.ConfigUtils.getFieldConfig(config, field);
  if (!hasFieldConfig) {
    return undefined;
  }
  // tip: If there are only constants, and setting `showErrorMessage` is on, user will see an error and can fix the value
  const hasFieldOrFunc = fieldSrc === "func" || !!valueSrc?.some(isFieldOrFunc);
  const errors = getValidationErrors({ type: "group", children1: [rule] }, meta, hasFieldOrFunc);
  if (!errors || errors.length) {
    return errors?.[0];
  }
  const valueSources = Utils.ConfigUtils.getValueSourcesForFieldOp(config, field, operator!);
  const badInd = valueSrc?.findIndex(src => src && !valueSources.includes(src)) ?? -1;
  const descr = badInd === -1 ? "these values" : ({
    field: `field ${value[badInd]} as a value`,
    func: "function as a value",
    value: `constant ${JSON.stringify(value[badInd])} as a value`,
  } as Record<string, string>)[valueSrc![badInd]!];
  return `Operator "${operator}" doesn't support ${descr}`;
};

// Same as `validateRule()`, but for a value of a case
const validateCaseValue = (properties: CaseGroupProperties, meta: Meta): string | undefined => {
  const [valueSrc] = properties.valueSrc ?? [];
  const [value] = properties.value ?? [];
  if ((value ?? null) === null) {
    return undefined;
  }
  const errors = getValidationErrors(
    { type: "switch_group", children1: [{ type: "case_group", properties }] }, meta, isFieldOrFunc(valueSrc)
  );
  if (!errors || errors.length) {
    return errors?.[0];
  }
  const descr = valueSrc === "field" ? `Field ${value}` : valueSrc === "func" ? "Function" : `Constant ${JSON.stringify(value)}`;
  return `${descr} can't be used as a value of CASE`;
};

// Reports a literal like 1.0 that would be exported as 1
const isChangedNumber = (val: ValueObj | undefined, meta: Meta): boolean => {
  const literal = val?._numberLiteral;
  if (literal) {
    meta.errors.push(getChangedNumberError(literal, Number(literal)));
  }
  return !!literal;
};

// `5 < num` is same as `num > 5`
const MIRRORED_OPERATORS: Record<string, string> = {
  "=": "=",
  "<>": "<>",
  "!=": "!=",
  "<": ">",
  "<=": ">=",
  ">": "<",
  ">=": "<=",
};

const isConstant = (logic: OutLogic | undefined, conv: Conv, config: Config, meta: Meta): boolean => {
  // tip: function like `TO_DATE('2020-01-01', 'YYYY-MM-DD')` is converted to a value.
  // Errors will be reported on converting
  return !!logic?.valueType || !!logic?.func && !!convertValueFunc(logic, conv, config, {...meta, errors: [], warnings: []});
};

// Rule should have a field or function at LHS
const moveConstantToRight = (logic: OutLogic, conv: Conv, config: Config, meta: Meta) => {
  const [left, right, ...rest] = logic.children ?? [];
  const mirroredOp = MIRRORED_OPERATORS[logic.operator!];
  if (mirroredOp && !rest.length && isConstant(left, conv, config, meta) && right && !isConstant(right, conv, config, meta)) {
    logic.operator = mirroredOp;
    logic.children = [right, left];
  }
};

const convertOp = (logic: OutLogic, conv: Conv, config: Config, meta: Meta, parentLogic?: OutLogic): JsonRule | undefined => {
  moveConstantToRight(logic, conv, config, meta);
  const sqlOperator = logic.operator; // tip: can be changed by `sqlImport`
  let opKeys = conv.operators[logic.operator!];
  let opKey = opKeys?.[0];
  let convChildren;
  let operatorOptions;

  // tip: Even if opKeys.length === 1, still try to use `convertOpFunc` to let `sqlImport` be applied first (eg. `not_like` op)
  const convFuncOp = convertOpFunc(logic, conv, config, meta, parentLogic)!;
  if (convFuncOp?.error) {
    meta.errors.push(convFuncOp.error);
    return undefined;
  } else if (convFuncOp) {
    opKey = convFuncOp.operator!;
    convChildren = convFuncOp.children;
    operatorOptions = convFuncOp.operatorOptions;
  } else if (logic.operator) {
    // Pre-convert children of type field or value (to determine expected type for other children of type function)
    const preConvChildren: Record<number, ValueObj | undefined> = Object.fromEntries(
      (logic.children || [])
        .map((a, i) => [i, a])
        .filter(([_i, a]) => ((a as OutLogic).value !== undefined || (a as OutLogic).field !== undefined))
        .map(([i, a]) => [i, convertArg(a as OutLogic, conv, config, meta, logic)])
    );
    // Predict return type for function at RHS based on field type in LHS (and vice versa) (needed to distinguish between date and datetime)
    const expectedTypes = [...new Set(
      Object.values(preConvChildren).map(v => v?.valueType ?? v?._maybeValueType).filter(v => !!v)
    )];
    const expectedType = expectedTypes.length === 1 ? expectedTypes[0] : undefined;
    for (const child of logic.children || []) {
      if (child.func && !child._type) {
        child._type = expectedType;
      }
    }
    // Convert
    convChildren = (logic.children || []).map((a, i) => preConvChildren[i] ?? convertArg(a, conv, config, meta, logic)); 
    const isMultiselect = convChildren.filter(ch => ch?.valueType === "multiselect").length > 0;
    const isSelect = convChildren.filter(ch => ch?.valueType === "select").length > 0;
    if (opKeys?.length > 1) {
      if (isMultiselect) {
        opKeys = opKeys.filter(op => !["equal", "not_equal", "select_equals", "select_not_equals"].includes(op));
      } else if (isSelect) {
        opKeys = opKeys.filter(op => !["equal", "not_equal"].includes(op));
      }
      opKey = opKeys?.[0];
    }

    if (!opKeys?.length) {
      meta.errors.push(`Can't convert ${getLogicDescr(logic)}`);
      return undefined;
    } else if (opKeys.length > 1 && !["=", "!=", "<>"].includes(logic.operator!)) {
      meta.warnings.push(`SQL operator "${logic.operator}" can be converted to several operators: ${opKeys.join(", ")}`);
    }
  } else {
    meta.errors.push(`Can't convert ${getLogicDescr(logic)}`);
    return undefined;
  }

  if (convChildren?.some(c => !c)) {
    // tip: Rule without one of operands is incomplete and will be removed by validation. Errors are already reported
    return undefined;
  }

  const [left, ...right] = convChildren || [];
  if (left?.valueSrc === "value") {
    meta.errors.push(`Left side of operator ${sqlOperator ?? opKey} should be a field or function, but got ${String(left.value)}`);
    return undefined;
  }
  // tip: For a numeric column `num = 1.0` is same as `num = 1`.
  // But for a text column in SQLite `str = 1.0` is same as `str = '1.0'`
  if (left?.valueType !== "number" && right.some(v => isChangedNumber(v as ValueObj, meta))) {
    return undefined;
  }
  const properties: RuleProperties = {
    operator: opKey,
    value: [],
    valueSrc: [],
    valueType: [],
    valueError: [],
    field: undefined,
  };
  if (operatorOptions) {
    properties.operatorOptions = operatorOptions;
  }
  if (left?.valueSrc === "field") {
    properties.field = left.value;
    properties.fieldSrc = "field";
  } else if (left?.valueSrc === "func") {
    properties.field = left.value;
    properties.fieldSrc = left.valueSrc;
  }

  const resolvedOp = resolveEmptyOperator(opKey, properties.field, config, meta);
  if (!resolvedOp) {
    return undefined;
  }
  opKey = resolvedOp.opKey;
  properties.operator = opKey;
  if (resolvedOp.not) {
    logic.not = !logic.not;
  }

  const opDef = Utils.ConfigUtils.getOperatorConfig(config, opKey, properties.field ?? undefined);
  if ((opDef?.cardinality ?? 1) > 0 && right.some(v => v?.valueSrc === "value" && v.value === null && !v.valueError)) {
    meta.errors.push("Can't compare with NULL, use IS NULL");
    return undefined;
  }
  // const opCardinality = opDef?.cardinality;
  const opValueTypes = opDef?.valueTypes;
  if (logic.not && config.settings.reverseOperatorsForNot && canUseOperator(opDef?.reversedOp, properties.field, config)) {
    properties.operator = opDef!.reversedOp;
    logic.not = false;
  }

  right.forEach((v, i) => {
    if (v) {
      properties.valueSrc![i] = v?.valueSrc as ValueSource;
      let valueType: string = v?.valueType;
      let finalVal = v?.value;
      if (valueType && opValueTypes && !opValueTypes.includes(valueType)) {
        meta.warnings.push(`Operator "${opKey}" supports value types [${opValueTypes.join(", ")}] but got ${valueType}`);
      }
      if (left?.valueType === "select" && v?.valueSrc === "value" && valueType === "number") {
        // tip: Values in the list can be numeric. If the value is not in the list, validation will report it
        valueType = "select";
      }
      if (opValueTypes?.length === 1) {
        valueType = opValueTypes[0];
      }
      if (valueType && v?.valueSrc === "value") {
        finalVal = checkSimpleValueType(finalVal, valueType);
      }
      properties.valueType![i] = valueType;
      properties.value[i] = finalVal;
      if (v?.valueError) {
        properties.valueError![i] = v.valueError;
      }
    }
  });
  const rule: JsonRule = {
    type: "rule",
    properties,
  };
  // tip: should be called after reversing the operator
  const error = validateRule(rule, meta);
  if (error) {
    meta.errors.push(error);
    return undefined;
  }
  return rule;
};

const resolveField = (logic: OutLogic, config: Config): string => {
  const { fieldSeparator } = config.settings;
  const fieldParts = logic.fieldParts ?? [logic.table, logic.field].filter(v => !!v) as string[];
  const hasConfig = (field: string) => !!Utils.ConfigUtils.getFieldConfig(config, field);
  const fullName = fieldParts.join(fieldSeparator);

  // Name can start with a database and a schema, which are not used in config.
  // So remove them one by one until the name is found in config, but keep the table
  let parts = fieldParts;
  while (parts.length) {
    const field = parts.join(fieldSeparator);
    if (hasConfig(field)) {
      return field;
    }
    if (parts.length <= 2) {
      break;
    }
    if (hasConfig(parts[0])) {
      // it's not a schema, but a known field without such subfield
      return fullName;
    }
    parts = parts.slice(1);
  }

  // legacy
  for (const [fieldPath, fieldConfig, fieldKey] of Utils.ConfigUtils.iterateFields(config)) {
    if (fieldConfig.tableName === logic.table && fieldKey === logic.field) {
      return fieldPath;
    }
  }
  return fullName;
};

// tip: `toLowerCase()` would also change letters like É, but SQLite doesn't
const toLowerCaseAscii = (str: string): string => str.replace(/[A-Z]+/g, s => s.toLowerCase());

// Finds a field by name of a column. Names are case-insensitive (only for ASCII letters), like in SQLite
export const findColumn = (name: string, config: Config): string | undefined => {
  let found: string | undefined;
  let foundPriority = 0;
  for (const [fieldPath, _fieldConfig, fieldKey] of Utils.ConfigUtils.iterateFields(config)) {
    if (toLowerCaseAscii(fieldKey) === toLowerCaseAscii(name)) {
      const priority = 1 + (fieldPath === fieldKey ? 1 : 0) + (fieldKey === name ? 2 : 0);
      if (priority > foundPriority) {
        found = fieldPath;
        foundPriority = priority;
      }
    }
  }
  return found;
};

const convertArg = (logic: OutLogic | undefined, conv: Conv, config: Config, meta: Meta, parentLogic?: OutLogic): ValueObj | undefined => {
  if (logic?.valueType) {
    const sqlType = logic?.valueType;
    let valueType: string | undefined = SqlPrimitiveTypes[sqlType];
    let _maybeValueType;
    if (!valueType) {
      meta.warnings.push(`Unexpected value type ${sqlType}`);
    }
    const value = logic.value; // todo: convert ?
    if (valueType === "text") {
      // fix issues with date/time values
      if (value.match(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/)) {
        _maybeValueType = "datetime";
      }
      if (value.match(/^\d{4}-\d{2}-\d{2}$/)) {
        _maybeValueType = "date";
      }
      valueType = undefined;
    }
    return {
      valueSrc: "value",
      valueType,
      _maybeValueType,
      value,
      _numberLiteral: logic.numberLiteral,
    };
  } else if (logic?.field) {
    const field = resolveField(logic, config);
    const fieldConfig = Utils.ConfigUtils.getFieldConfig(config, field) as Field | undefined;
    const valueType = fieldConfig?.type;
    return {
      valueSrc: "field",
      valueType,
      value: field,
    };
  } else if (logic?.children && logic._type === "expr_list") {
    if (!logic.values) {
      meta.errors.push(`Only list of values of one type is supported, but got (${logic.children.map(ch => String(ch.value ?? ch.field ?? getLogicDescr(ch))).join(", ")})`);
      return undefined;
    }
    return {
      valueSrc: "value",
      valueType: "multiselect",
      value: logic.values,
      _numberLiteral: logic.children.find(ch => ch.numberLiteral)?.numberLiteral,
    };
  } else if (logic?.value) {
    const value = logic.value; // todo: convert ?
    return {
      valueSrc: "value",
      value,
    };
  } else {
    const maybeFunc = convertValueFunc(logic, conv, config, meta, parentLogic) || convertFunc(logic, conv, config, meta, parentLogic);
    if (maybeFunc) {
      return maybeFunc;
    }
  }

  meta.errors.push(`Unexpected arg: ${getLogicDescr(logic)}`);
  return undefined;
};

const convertFuncArg = (logic: any, argConfig: FuncArg | undefined, conv: Conv, config: Config, meta: Meta, parentLogic?: OutLogic): ValueObj => {
  if (typeof logic === "object" && logic !== null && !Array.isArray(logic)) {
    return convertArg(logic as OutLogic, conv, config, meta, parentLogic)!;
  }
  return {
    valueSrc: "value",
    value: logic,
    //valueType: // todo: see SpelPrimitiveTypes[spel.type] or argConfig
  };
};

// `meta` should contain either `funcKey` or `opKey`
const useImportFunc = (
  sqlImport: SqlImportFunc, logic: OutLogic | undefined, conv: Conv, config: Config, meta: Meta
): FuncWithArgsObj | OperatorObj | ValueObj | undefined => {
  let parsed: Record<string, any> | undefined;
  let widgetConfig: BaseWidget | undefined;
  if (meta.widgetKey) {
    widgetConfig = config.widgets[meta.widgetKey] as BaseWidget;
  }
  const args: any[] = [config.ctx, logic!, widgetConfig, config.settings.sqlDialect];
  try {
    parsed = (sqlImport as any).call(...args);
  } catch(_e) {
    // can't be parsed
  }

  if (parsed) {
    const funcKey = parsed?.func as string ?? meta.funcKey;
    const sqlFunc = logic?.func;
    const parseKey = meta.opKey ?? meta.funcKey ?? meta.widgetKey ?? meta.outType ?? "?";
    if (parsed?.children) {
      return {
        operator: parsed.operator ?? meta.opKey,
        children: (parsed as OutLogic).children?.map(ch => convertArg(ch, conv, config, meta, logic)),
        operatorOptions: parsed.operatorOptions,
      } as OperatorObj;
    } else if (meta.outType === "op" && parsed?.error) {
      return {
        error: parsed.error as string,
      } as OperatorObj;
    } else if (parsed?.args) {
      const funcConfig = Utils.ConfigUtils.getFuncConfig(config, funcKey);
      const args: FuncArgsObj = {};
      for (const argKey in parsed.args) {
        const argLogic = parsed.args[argKey] as OutLogic;
        const argConfig = funcConfig?.args[argKey];
        args[argKey] = convertFuncArg(argLogic, argConfig, conv, config, meta, logic);
      }
      return {
        func: funcKey,
        funcConfig,
        args,
      };
    } else if (Object.keys(parsed).includes("value")) {
      const { value, error } = parsed;
      if (error) {
        meta.errors.push(`Error while parsing ${parseKey} with func ${sqlFunc ?? "?"}: ${error}`);
      }
      return {
        value,
        valueType: widgetConfig?.type,
        valueSrc: "value",
        valueError: error,
      };
    } else {
      meta.errors.push(`Result of parsing as ${parseKey} should contain either 'children' or 'args' or 'value'`);
    }
  }

  return undefined;
};


const convertOpFunc = (logic: OutLogic, conv: Conv, config: Config, meta: Meta, parentLogic?: OutLogic): OperatorObj | undefined => {
  let unsupported: OperatorObj | undefined;
  for (const opKey in conv.opFuncs) {
    for (const f of conv.opFuncs[opKey]) {
      const parsed = useImportFunc(f, logic, conv, config, {...meta, opKey: opKey, outType: "op"}) as OperatorObj | undefined;
      if (parsed?.error) {
        // other operator can support it
        unsupported ??= parsed;
      } else if (parsed) {
        return parsed;
      }
    }
  }
  return unsupported;
};

const convertValueFunc = (logic: OutLogic | undefined, conv: Conv, config: Config, meta: Meta, parentLogic?: OutLogic): ValueObj | undefined => {
  for (const widgetKey in conv.valueFuncs) {
    for (const f of conv.valueFuncs[widgetKey]) {
      const parsed = useImportFunc(f, logic, conv, config, {...meta, outType: "value", widgetKey});
      if (parsed) {
        return parsed as ValueObj;
      }
    }
  }
  return undefined;
};

const convertFunc = (
  logic: OutLogic | undefined, conv: Conv, config: Config, meta: Meta, parentLogic?: OutLogic
): ValueObj | undefined => {
  let funcKey: string | undefined, argsObj: FuncArgsObj | undefined, funcConfig: Func | undefined | null;

  for (const [f, fc] of Utils.ConfigUtils.iterateFuncs(config)) {
    const { sqlFunc, sqlImport } = fc;
    if (sqlImport) {
      const parsed = useImportFunc(sqlImport, logic, conv, config, {...meta, funcKey: f, outType: "func"}) as FuncWithArgsObj;
      if (parsed) {
        funcKey = parsed.func;
        funcConfig = parsed.funcConfig;
        argsObj = parsed.args;

        // Special case to distinct date and datetime
        let isOk = true;
        if (funcConfig) {
          const funcType = funcConfig!.returnType;
          if (["date", "datetime"].includes(funcType)) {
            if (logic?._type && ["date", "datetime"].includes(logic._type) && logic._type !== funcType) {
              isOk = false;
            }
            const dateArgsKeys = Object.keys(funcConfig.args ?? []).filter(k => ["date", "datetime"].includes(funcConfig!.args[k].type));
            for (const k of dateArgsKeys) {
              const argConfig = funcConfig.args[k];
              const expectedType = argConfig.type;
              const realType = argsObj[k]?.valueType;
              if (realType && realType != expectedType) {
                isOk = false;
              }
            }
          }
        }
        if (isOk) {
          break;
        }
      }
    }
    if (sqlFunc && sqlFunc === logic?.func) {
      funcKey = f;
      funcConfig = Utils.ConfigUtils.getFuncConfig(config, funcKey);
      const funcType = funcConfig!.returnType;
      argsObj = {};
      let argIndex = 0;
      for (const argKey in funcConfig!.args) {
        const argLogic = logic.children?.[argIndex];
        const argConfig = funcConfig?.args[argKey];
        argsObj[argKey] = convertFuncArg(argLogic, argConfig, conv, config, meta, logic);
        argIndex++;
      }
      // Special case to distinct date and datetime for args of function
      let isOk = true;
      if (["date", "datetime"].includes(funcType)) {
        if (parentLogic?.func && parentLogic?._type && ["date", "datetime"].includes(parentLogic._type)) {
          const expectedFuncType = parentLogic._type;
          if (expectedFuncType != funcType) {
            isOk = false;
          }
        }
      }
      if (isOk) {
        break;
      }
    }
  }

  if (funcKey) {
    const funcArgs: FuncArgsObj = {};
    for (const argKey in funcConfig?.args) {
      const argConfig = funcConfig.args[argKey];
      let argVal = argsObj?.[argKey];
      if (argVal === undefined) {
        argVal = argConfig?.defaultValue;
        if (argVal === undefined) {
          if (argConfig?.isOptional) {
            //ignore
          } else {
            meta.errors.push(`No value for arg ${argKey} of func ${funcKey}`);
            return undefined;
          }
        } else {
          argVal = {
            value: argVal,
            valueSrc: (argVal as any)["func"] ? "func" : "value",
            valueType: argConfig.type,
          };
        }
      }
      if (isChangedNumber(argVal, meta)) {
        return undefined;
      }
      if (argVal)
        funcArgs[argKey] = argVal;
    }

    return {
      valueSrc: "func",
      value: {
        func: funcKey,
        args: funcArgs
      } as FuncValue,
      valueType: funcConfig!.returnType,
    };
  } else {
    meta.errors.push(`Unexpected func: ${getLogicDescr(logic)}`);
    return undefined;
  }
};

const wrapInDefaultConj = (rule: JsonAnyRule, config: Config, not = false): JsonGroup => {
  return {
    type: "group",
    id: Utils.uuid(),
    children1: [
      rule,
    ],
    properties: {
      conjunction: Utils.DefaultUtils.defaultConjunction(config),
      not: not || false
    }
  };
};

const checkSimpleValueType = (val: any, valueType: string) => {
  if (val != null && val?.func === undefined) {
    if (valueType === "text") {
      val = "" + val;
    } else if (valueType === "multiselect" && val?.map === undefined) {
      val = [val];
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
  return val;
};
