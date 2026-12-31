/* eslint-disable @typescript-eslint/no-redundant-type-constituents, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */

import { SqlDialect, Utils } from "@react-awesome-query-builder/core";
import type { Meta, OutLogic, OutSelect, StringDialect } from "./types";
import { SqlPrimitiveTypes } from "./conv";
import { processNumber, restoreNumbers } from "./numbers";
import {
  // ext
  ConjExpr, BinaryExpr, UnaryExpr, AnyExpr, Logic, BaseExpr, ColumnRefExt, NameExpr,
  // orig
  AST, Select, Function as SqlFunction, ExpressionValue, ExprList, LocationRange,
  ColumnRef, ValueExpr, Value, Case, Interval, Column,
} from "node-sql-parser";


export const processAst = (sqlAst: AST, meta: Meta): OutSelect => {
  if (sqlAst.type !== "select") {
    meta.errors.push(`Expected SELECT, but got ${sqlAst.type}`);
  }
  const select = sqlAst as Select;
  // tip: These clauses change the result, so WHERE alone would have a different meaning
  const unsupportedClauses = [
    select.set_op?.toUpperCase(), // UNION, INTERSECT, EXCEPT
    select.having ? "HAVING" : undefined,
    select.collate ? "COLLATE" : undefined, // for MariaDB it's here if used at the end of WHERE
  ].filter(c => !!c);
  if (unsupportedClauses.length) {
    meta.errors.push(...unsupportedClauses.map(c => `${c} is not supported`));
    return {};
  }
  if (select.where) {
    // tip: Expressions in SELECT are not conditions, so should not be used instead of WHERE, even if it can't be processed
    return {
      where: processLogic(select.where, meta),
    };
  }
  const selectExpr = ((select.columns ?? []) as Column[]).find(c => c.type === "expr");
  if (!selectExpr?.expr) {
    meta.errors.push("No logic found in WHERE/SELECT");
  }
  return {
    select: processLogic(selectExpr?.expr as Logic, meta),
  };
};

const processLogic = (logic: Logic | null | undefined, meta: Meta, not = false): OutLogic | undefined => {
  if (!logic) {
    return undefined;
  }
  const { collate, suffix } = logic as BaseExpr;
  if (collate || suffix?.collate) {
    meta.errors.push("COLLATE is not supported");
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
      const escapeExpr = (expr.right as ValueWithEscape).escape?.value;
      const escape = escapeExpr && processValue(escapeExpr, meta);
      if (escape?.field) {
        meta.errors.push(`ESCAPE should be a string, but got field ${escape.field}`);
        return undefined;
      }
      const normPattern = normalizeLikePattern(pattern.value, escape ? String(escape.value) : undefined, meta);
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

const TEXT_TYPES = ["single_quote_string", "double_quote_string", "string", "var_string", "natural_string"];
const isTextType = (type?: string): boolean => TEXT_TYPES.includes(type!);

interface EscapeRules {
  octal: string;
  hex: string;
  // any other char after \ is taken as is
  chars: Record<string, string>;
}

const ESCAPE_RULES: Record<Exclude<StringDialect, SqlDialect>, EscapeRules> = {
  // https://docs.snowflake.com/en/sql-reference/data-types-text
  Snowflake: {
    octal: "[0-3][0-7]{2}",
    hex: "x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}",
    chars: { "0": "\0", "b": "\b", "f": "\f", "n": "\n", "r": "\r", "t": "\t" },
  },
  // Like in MySQL, but supports codes of chars
  // Same rules are in Spark: https://spark.apache.org/docs/latest/sql-ref-literals.html
  Hive: {
    octal: "[01][0-7]{2}",
    hex: "u[0-9a-fA-F]{4}",
    // tip: \% and \_ are not changed, they make sense only for LIKE
    chars: { "0": "\0", "b": "\b", "n": "\n", "r": "\r", "t": "\t", "Z": "\x1a", "%": "\\%", "_": "\\_" },
  },
  // Based on old PostgreSQL where all strings are like E''
  Redshift: {
    octal: "[0-3]?[0-7]{1,2}",
    hex: "x[0-9a-fA-F]{1,2}",
    chars: { "b": "\b", "f": "\f", "n": "\n", "r": "\r", "t": "\t" },
  },
};

const unescapeByRules = (str: string, quote: string, { octal, hex, chars }: EscapeRules): string => {
  const regex = new RegExp(`\\\\(?:(${octal})|(${hex})|([^]))|''|""`, "g");
  return str.replace(regex, (found: string, octalCode?: string, hexCode?: string, char?: string) => {
    if (octalCode) {
      return String.fromCharCode(parseInt(octalCode, 8));
    }
    if (hexCode) {
      return String.fromCharCode(parseInt(hexCode.slice(1), 16));
    }
    if (char !== undefined) {
      return chars[char] ?? char;
    }
    return found === quote + quote ? quote : found;
  });
};

// tip: parser returns content of string literals with escape sequences like \' or ''
const unescapeString = (str: string, type: string, { sqlDialect }: Meta): string => {
  // see `hideEscapeSequences`
  str = str.replace(/\\\\/g, "\\");
  if (!isTextType(type)) {
    return str;
  }
  const quote = type === "double_quote_string" || type === "string" ? "\"" : "'";
  if (sqlDialect === "Snowflake" || sqlDialect === "Hive" || sqlDialect === "Redshift") {
    return unescapeByRules(str, quote, ESCAPE_RULES[sqlDialect]);
  }
  return Utils.ExportUtils.SqlString.unescapeStr(str, sqlDialect, quote);
};

const getExprValue = (expr: ValueExpr, meta: Meta, not = false): string | number | boolean => {
  let value = expr.value;
  if (expr.type === "boolean" && not) {
    value = !value;
  }
  if (typeof value === "string") {
    value = unescapeString(restoreNumbers(value, meta), expr.type, meta);
  }
  // todo: date literals?
  return value;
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
  const { doubleQuotes } = meta;
  if ((expr as unknown as ColumnRefExt).array_index?.length) {
    // tip: Eg. `5.e3` for Snowflake is parsed as 5 with an index
    meta.errors.push("Index of array is not supported");
    return undefined;
  }
  if (type as string === "double_quote_string" && expr.value !== "" && doubleQuotes && doubleQuotes !== "string") {
    const name = getIdentifier(expr as ValueExpr, meta).replace(/""/g, "\"");
    const column = doubleQuotes === "nameOrString" ? meta.findColumn?.(name) : name;
    return column ? {
      field: column,
      fieldParts: [column],
    } : {
      valueType: "single_quote_string",
      value: name,
    };
  }
  if (["number", "bigint"].includes(type)) {
    return processNumber(expr.value as number | string, type, meta);
  }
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

// Names of columns, tables and functions. Unlike in string literals, \ is a regular char there, except for BigQuery
const getIdentifier = (expr: string | { value: unknown }, meta: Meta): string => {
  const { sqlDialect } = meta;
  // see `hideEscapeSequences`
  const name = restoreNumbers(String(typeof expr === "string" ? expr : expr.value), meta).replace(/\\\\/g, "\\");
  // https://cloud.google.com/bigquery/docs/reference/standard-sql/lexical#quoted_identifiers
  return sqlDialect === "BigQuery" ? Utils.ExportUtils.SqlString.unescapeStr(name, sqlDialect) : name;
};

const getNameParts = (expr: NameExpr | null | undefined, meta: Meta): string[] => {
  if (expr === null || expr === undefined) {
    return [];
  }
  if (typeof expr === "object" && "left" in expr) {
    return [...getNameParts(expr.left, meta), ...getNameParts(expr.right, meta)];
  }
  return [getIdentifier(expr, meta)];
};

const processField = (expr: ColumnRef, meta: Meta, not = false): OutLogic | undefined => {
  if (expr.type === "expr") {
    return undefined;
  }
  const parentheses = (expr as BaseExpr).parentheses;
  const { db, schema, table: tableExpr, column, subFields, array_index } = expr as ColumnRefExt;
  const columnExpr = typeof column === "object" && "expr" in column ? column.expr : column;
  if (array_index?.length || typeof column === "object" && "offset" in column && column.offset?.length) {
    meta.errors.push("Index of array is not supported");
    return undefined;
  }
  const fieldParts = [db, schema, tableExpr, columnExpr, ...(subFields ?? [])].flatMap(e => getNameParts(e, meta));
  const [table, field] = [undefined, ...fieldParts].slice(-2) as [string | undefined, string];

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
      fieldParts,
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
  const { schema, name } = expr.name as { schema?: ValueExpr | null, name?: ValueExpr | ValueExpr[] };
  // tip: for BigQuery parser puts name of function without schema to `schema`. For Trino `name` can be not an array
  const nameExprs = [schema, ...(Array.isArray(name) ? name : [name])].filter(e => !!e) as ValueExpr[];
  // tip: function with a schema is not a built-in function, even if it has the same name
  const funcName = nameExprs.map(e => getIdentifier(e, meta)).join(".");
  const nameType = nameExprs[nameExprs.length - 1]?.type as string;
  // tip: in other databases quoted name can't be used to call a built-in function, or is case-sensitive
  const isQuotedBigQueryFunc = meta.sqlDialect === "BigQuery" && nameType === "backticks_quote_string";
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

  if (nameType === "default" && funcName === "NOT") {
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
  } else if (nameType === "default" || isQuotedBigQueryFunc) {
    const flatizeArgs = funcName === "IF";
    const args = getArgs();
    if (!args) {
      return undefined;
    }
    ret = {
      func: funcName,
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
    meta.errors.push(`Unexpected function name ${JSON.stringify(expr.name)}`);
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
