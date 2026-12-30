/* eslint-disable @typescript-eslint/no-redundant-type-constituents, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */

import { Utils } from "@react-awesome-query-builder/core";
import type { Meta, OutLogic, OutSelect } from "./types";
import { SqlPrimitiveTypes } from "./conv";
import {
  // ext
  ConjExpr, BinaryExpr, UnaryExpr, AnyExpr, Logic, BaseExpr,
  // orig
  AST, Select, Function as SqlFunction, ExpressionValue, ExprList, LocationRange,
  ColumnRef, ValueExpr, Value, Case, Interval, Column,
} from "node-sql-parser";


export const processAst = (sqlAst: AST, meta: Meta): OutSelect => {
  if (sqlAst.type !== "select") {
    meta.errors.push(`Expected SELECT, but got ${sqlAst.type}`);
  }
  const select = sqlAst as Select;
  const pWhere = processLogic(select.where, meta);
  const selectExpr = ((select.columns ?? []) as Column[]).find(c => c.type === "expr");
  const pSelectExpr = processLogic(selectExpr?.expr as Logic, meta);
  const hasLogic = select.where || selectExpr?.expr;
  if (!hasLogic) {
    meta.errors.push("No logic found in WHERE/SELECT");
  }
  return {
    where: pWhere,
    select: pSelectExpr,
  };
};

const processLogic = (logic: Logic | null | undefined, meta: Meta, not = false): OutLogic | undefined => {
  if (!logic) {
    return undefined;
  }
  const errorsCnt = meta.errors.length;
  let ret: OutLogic | undefined;
  if (logic.type === "function") {
    ret = processFunc(logic as SqlFunction, meta, not);
  } else if (logic.type === "binary_expr") {
    if (["AND", "OR"].includes((logic as BinaryExpr).operator)) {
      ret = processConj(logic as ConjExpr, meta, not);
    } else {
      ret = processBinaryOp(logic as BinaryExpr, meta, not);
    }
  } else if (logic.type === "unary_expr") {
    if ((logic as UnaryExpr).operator === "NOT") {
      const subFilter = (logic as UnaryExpr).expr;
      ret = processLogic(subFilter, meta, !not);
      if (ret) {
        ret.parentheses = true;
      }
    } else {
      meta.errors.push(`Unexpected unary operator ${(logic as UnaryExpr).operator}`);
    }
  } else if (logic.type === "expr_list") {
    ret = processExprList(logic as ExprList, meta, not);
  } else if (logic.type === "case") {
    ret = processCase(logic as Case, meta, not);
  } else if (logic.type === "column_ref") {
    ret = processField(logic as ColumnRef, meta, not);
  } else if (logic.type === "interval") {
    ret = processInterval(logic as Interval, meta, not);
  } else if ((logic as Value).value !== undefined) {
    ret = processValue(logic as Value, meta, not);
  } else {
    // todo: aggr_func (like COUNT)
    meta.errors.push(`Unexpected logic type ${logic.type}`);
  }
  if (!ret && meta.errors.length === errorsCnt) {
    meta.errors.push(`Can't process logic of type ${logic.type}`);
  }
  return ret;
};

// Expression without one of operands would have a different meaning, so returns undefined if any can't be processed
const processOperands = (operands: Logic[], meta: Meta): OutLogic[] | undefined => {
  const res = operands.map(o => processLogic(o, meta));
  return res.every(o => !!o) ? res as OutLogic[] : undefined;
};

const processConj = (expr: ConjExpr, meta: Meta, not = false): OutLogic | undefined => {
  const parentheses = expr.parentheses;
  const conj = expr.operator;
  // flatize OR/AND
  const childrenChain = [
    processLogic(expr.left, meta),
    processLogic(expr.right, meta),
  ].filter(c => !!c) as OutLogic[];
  const children = childrenChain.reduce((acc, child) => {
    const canFlatize = child?.conj === conj && !child.parentheses && !child.not;
    const flat = canFlatize ? (child.children ?? []) : [child];
    return [...acc, ...flat];
  }, [] as OutLogic[]);
  return {
    parentheses,
    not,
    conj,
    children,
  };
};

const processCase = (expr: Case, meta: Meta, not = false): OutLogic | undefined => {
  const parentheses = (expr as BaseExpr).parentheses;
  const children = expr.args
    .map(arg => {
      if (!["when", "else"].includes(arg.type)) {
        meta.errors.push(`Unexpected type ${arg.type} inside CASE`);
      }
      return {
        cond: arg.type === "when" ? processLogic(arg.cond, meta) : undefined,
        result: processLogic(arg.result, meta),
      };
    })
    .filter(a => !!a) as OutLogic[];
  return {
    parentheses,
    children,
    _type: "case",
    not,
  };
};

const processBinaryOp = (expr: BinaryExpr, meta: Meta, not = false): OutLogic | undefined => {
  const parentheses = expr.parentheses;
  const operator = expr.operator;
  let children = processOperands([expr.left, expr.right], meta);
  if (!children) {
    return undefined;
  }
  if (operator === "BETWEEN" || operator === "NOT BETWEEN") {
    // flatize BETWEEN
    children = [
      children[0],
      ...(children[1].children ?? []),
    ].filter(c => !!c);
  }
  if (operator === "LIKE" || operator === "NOT LIKE") {
    const pattern = children[1];
    if (typeof pattern.value === "string" && isTextType(pattern.valueType)) {
      const escape = (expr.right as ValueWithEscape).escape?.value;
      const normPattern = normalizeLikePattern(pattern.value, escape ? getExprStringValue(escape, meta) : undefined, meta);
      if (normPattern === undefined) {
        return undefined;
      }
      pattern.value = normPattern;
    }
  }
  return {
    parentheses,
    not,
    children,
    operator,
  };
};

// `'%a!%b%' ESCAPE '!'`
type ValueWithEscape = { escape?: { value?: ValueExpr } };

// Makes \ to be the only escape char, as expected by `sqlImport`
const normalizeLikePattern = (pattern: string, escapeChar: string | undefined, meta: Meta): string | undefined => {
  if (escapeChar === undefined && !meta.noLikeEscape) {
    escapeChar = "\\";
  }
  if (escapeChar && Array.from(escapeChar).length > 1) {
    meta.errors.push(`ESCAPE should be a single character, but got '${escapeChar}'`);
    return undefined;
  }
  // tip: iterate over code points, not UTF-16 code units
  const chars = Array.from(pattern);
  let res = "";
  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    if (char === escapeChar) {
      // tip: escape char at the end is not valid, will be reported by `sqlImport`
      res += "\\" + (chars[++i] ?? "");
    } else if (char === "[" && meta.hasLikeBrackets) {
      // [%] is same as escaped %, but sets and ranges like [abc], [^a], [0-9] are not supported
      if (chars[i + 2] !== "]" || chars[i + 1] === "^" || chars[i + 1] === "]") {
        meta.errors.push(`Can't import LIKE pattern '${pattern}'. Character sets and ranges are not supported`);
        return undefined;
      }
      res += "\\" + chars[i + 1];
      i += 2;
    } else {
      res += char === "\\" ? "\\\\" : char;
    }
  }
  return res;
};

const TEXT_TYPES = ["single_quote_string", "double_quote_string", "string", "var_string", "natural_string", "regex_string"];
const isTextType = (type?: string): boolean => TEXT_TYPES.includes(type!);

// tip: parser returns content of string literals with escape sequences like \' or ''
const unescapeString = (str: string, type: string, { sqlDialect }: Meta): string => {
  // see `hideEscapeSequences`
  str = str.replace(/\\\\/g, "\\");
  if (!isTextType(type)) {
    return str;
  }
  const quote = type === "double_quote_string" || type === "string" ? "\"" : "'";
  if (sqlDialect === "BigQuery" && str.length >= 4 && str.startsWith(quote + quote) && str.endsWith(quote + quote)) {
    // triple-quoted string
    str = str.slice(2, -2);
  }
  if (type === "regex_string") {
    // raw string in BigQuery, like r'\d'
    return str;
  }
  return Utils.ExportUtils.SqlString.unescapeStr(str, sqlDialect, quote);
};

const getExprValue = (expr: ValueExpr, meta: Meta, not = false): string | number | boolean => {
  let value = expr.value;
  if (expr.type === "boolean" && not) {
    value = !value;
  }
  if (typeof value === "string") {
    value = unescapeString(value, expr.type, meta);
  }
  // todo: date literals?
  return value;
};

const getExprStringValue = (expr: ValueExpr, meta: Meta, not = false): string => {
  const v = getExprValue(expr, meta, not);
  return String(v);
};

const processExprList = (expr: ExprList, meta: Meta, not = false): OutLogic | undefined => {
  const children = processOperands(expr.value, meta);
  if (!children) {
    return undefined;
  }
  const valueTypes = children.map(ch => ch.valueType).filter(ev => !!ev);
  const uniqValueTypes = Array.from(new Set(valueTypes));
  const oneValueType = valueTypes.length === children.length && uniqValueTypes.length === 1 ? uniqValueTypes[0] : undefined;
  let values;
  if (oneValueType && SqlPrimitiveTypes[oneValueType]) {
    // it's list of primitive values
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    values = children.map(ch => ch.value);
  }
  return {
    children,
    not,
    _type: "expr_list",
    oneValueType,
    values,
  };
};

const processInterval = (expr: Interval, meta: Meta, not = false): OutLogic | undefined => {
  return {
    _type: "interval",
    ...(processValue(expr.expr, meta) ?? {}),
    unit: expr.unit,
  };
};

const processValue = (expr: Value, meta: Meta, not = false): OutLogic | undefined => {
  const {type} = expr as ValueExpr;
  const value = getExprValue(expr as ValueExpr, meta, not);
  if (type as string === "default") {
    // eg. E'abc' in PostgreSQL
    meta.errors.push(`Unsupported literal ${String(value)}`);
    return undefined;
  }
  return {
    // tip: `sqlImport` expects `*_quote_string` for text
    valueType: isTextType(type) && !type.endsWith("_quote_string") ? "single_quote_string" : type,
    value,
  };
};

const processField = (expr: ColumnRef, meta: Meta, not = false): OutLogic | undefined => {
  if (expr.type === "expr") {
    return undefined;
  }
  const parentheses = (expr as BaseExpr).parentheses;
  const field = typeof expr.column === "string" ? expr.column : getExprStringValue(expr.column.expr, meta, not);
  const table = expr.table ?? undefined;

  if (field === "") {
    // fix for empty string
    return {
      valueType: "single_quote_string",
      value: "",
    };
  } else {
    return {
      parentheses,
      field,
      table,
    };
  }
};

const flatizeTernary = (children: OutLogic[], meta: Meta) => {
  const flat: [OutLogic | undefined, OutLogic][] = [];
  if (children.length !== 3) {
    meta.errors.push(`Function IF should have 3 arguments, but got ${children.length}`);
    return undefined;
  }
  function _processTernaryChildren(tern: OutLogic[]) {
    const [cond, if_val, else_val] = tern;
    if (if_val.func === "IF") {
      meta.errors.push("Unexpected IF inside IF");
    }
    flat.push([cond, if_val]);
    if (else_val?.func === "IF") {
      _processTernaryChildren(else_val?.children!);
    } else {
      flat.push([undefined, else_val]);
    }
  }
  _processTernaryChildren(children);
  return flat;
};

const processFunc = (expr: SqlFunction, meta: Meta, not = false): OutLogic | undefined => {
  const nameType = expr.name.name[0].type as string;
  const firstName = expr.name.name[0].value;
  const getArgs = (): OutLogic[] | undefined => {
    if (expr.args) {
      if (expr.args.type === "expr_list") {
        return processOperands(expr.args.value, meta);
      } else {
        meta.errors.push(`Unexpected args type for func (${JSON.stringify(expr.name.name)}): ${JSON.stringify(expr.args.type)}`);
        return undefined;
      }
    }
    return [];
  };
  let ret: OutLogic | undefined;

  if (nameType === "default" && firstName === "NOT") {
    if (expr.args?.value.length === 1) {
      ret = getArgs()?.[0];
      if (!ret) {
        return undefined;
      }
      // ret.parentheses = true;
      ret.not = !ret.not;
      if (not) {
        ret.not = !ret.not;
      }
    } else {
      meta.errors.push(`Unexpected args for func NOT: ${JSON.stringify(expr.args?.value)}`);
    }
  } else if (nameType === "default" && firstName === "IFNULL") {
    // const defaultValue = args[1].value;
    ret = processLogic(expr.args?.value[0], meta, not);
  } else if (nameType === "default") {
    const flatizeArgs = firstName === "IF";
    const args = getArgs();
    if (!args) {
      return undefined;
    }
    ret = {
      func: firstName,
      children: args,
      not: not,
    };
    if (flatizeArgs) {
      ret.ternaryChildren = flatizeTernary(args, meta);
      if (!ret.ternaryChildren) {
        return undefined;
      }
    }
    return ret;
  } else {
    meta.errors.push(`Unexpected function name ${JSON.stringify(expr.name.name)}`);
  }
  return ret;
};


export const getLogicDescr = (logic?: OutLogic) => {
  if (logic?._type === "case") {
    // const cases = logic.children as {cond: OutLogic, result: OutLogic}[];
    return "CASE";
  } else if (logic?._type === "interval") {
    return `INTERVAL ${JSON.stringify(logic.value)} ${logic.unit}`;
  } else if (logic?.func) {
    return `${logic.func}()`;
  } else if (logic?.operator) {
    return `operator ${logic.operator}`;
  } else if (logic?._type === "expr_list") {
    return JSON.stringify(logic.values);
  }
  return JSON.stringify(logic);
};
