/* eslint-disable @typescript-eslint/no-redundant-type-constituents, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */

import {
  Utils, Config, JsonTree, ImmutableTree, SqlDialect,
} from "@react-awesome-query-builder/core";
import {
  Parser as NodeSqlParser, Option as SqlParseOption, AST,
} from "node-sql-parser";
import type { DoubleQuotes, Meta, OutSelect, StringDialect } from "./types";
import { processAst } from "./ast";
import { buildConv } from "./conv";
import { convertToTree, findColumn } from "./convert";
import { hasSameExponentials, markNumbers } from "./numbers";

const logger = Utils.OtherUtils.logger;

const DEFAULT_DATABASE = "Postgresql";

// Values of option `database` where \ is a regular char in string literals, like in PostgreSQL
const DATABASES_WITH_STANDARD_STRINGS = ["postgresql", "transactsql", "sqlite", "db2", "athena", "trino", "flinksql"];
// Values of option `database` where \ is not an escape char in LIKE patterns, if ESCAPE is not used
const DATABASES_WITHOUT_LIKE_ESCAPE = ["transactsql", "sqlite", "db2", "athena", "trino", "flinksql", "snowflake"];

// Values of option `database` with own escape sequences in string literals
const STRING_DIALECTS: Record<string, StringDialect> = {
  bigquery: "BigQuery",
  snowflake: "Snowflake",
  hive: "Hive",
  redshift: "Redshift",
};

const getStringSyntax = (config: Config, options?: SqlParseOption): Pick<Meta, "sqlDialect" | "noLikeEscape" | "hasLikeBrackets"> => {
  const { sqlDialect } = config.settings;
  const database = options?.database?.toLowerCase();
  if (sqlDialect || !database) {
    // tip: if nothing is set, use the same rules as for export
    return { sqlDialect };
  }
  return {
    sqlDialect: DATABASES_WITH_STANDARD_STRINGS.includes(database) ? "PostgreSQL" : (STRING_DIALECTS[database] ?? "MySQL"),
    noLikeEscape: DATABASES_WITHOUT_LIKE_ESCAPE.includes(database),
    hasLikeBrackets: database === "transactsql",
  };
};

// Values of option `database` where names are in double quotes
const DATABASES_WITH_DOUBLE_QUOTED_NAMES = ["postgresql", "redshift", "transactsql", "snowflake", "db2", "athena", "trino"];

const getDoubleQuotes = (config: Config, options?: SqlParseOption): DoubleQuotes => {
  const { sqlDialect } = config.settings;
  const database = (options?.database ?? DEFAULT_DATABASE).toLowerCase();
  if (sqlDialect === "MySQL" || sqlDialect === "BigQuery") {
    return "string";
  }
  if (database === "sqlite") {
    // https://www.sqlite.org/quirks.html#double_quoted_string_literals_are_accepted
    return "nameOrString";
  }
  return sqlDialect === "PostgreSQL" || DATABASES_WITH_DOUBLE_QUOTED_NAMES.includes(database) ? "name" : "string";
};

// Comments, quoted names, strings
const BIGQUERY_TOKENS = /--[^\n]*|#[^\n]*|\/\*[^]*?\*\/|`(?:\\[^]|[^\\`])*`|(\br)?('''|"""|'|")((?:\\[^]|(?!\2)[^\\])*)\2/gi;

// Parser doesn't support triple-quoted strings, and doesn't tell which quotes are used for raw strings (like r"\d").
// So replace them with regular strings with same value.
// Also parser doesn't support escaped ` in quoted names, so use its code instead
const replaceBigQueryTokens = (sqlStr: string, sqlDialect: SqlDialect | undefined): string => {
  const { SqlString } = Utils.ExportUtils;
  return sqlStr.replace(BIGQUERY_TOKENS, (found: string, raw?: string, quote?: string, content?: string) => {
    if (found.startsWith("`") && sqlDialect === "BigQuery") {
      return found.replace(/\\([^])/g, (seq, char) => char === "`" ? "\\x60" : seq);
    }
    const isTripleQuoted = quote?.length === 3;
    if (!raw && !isTripleQuoted) {
      return found;
    }
    let value = content!;
    if (isTripleQuoted) {
      value = value.replace(/\r\n?/g, "\n");
    }
    if (!raw) {
      value = SqlString.unescapeStr(value, "BigQuery");
    }
    return SqlString.canEscapeStr(value, sqlDialect) ? SqlString.escapeStr(value, sqlDialect) : found;
  });
};

// Parser decodes some escape sequences in string literals (like \n and \u0041), but not all, and doesn't respect the dialect.
// So hide them from parser by doubling \, and decode later in `unescapeString`
const hideEscapeSequences = (sqlStr: string, sqlDialect: Meta["sqlDialect"]): string => {
  if (sqlDialect === "PostgreSQL") {
    // \ is a regular char in string literals
    return sqlStr.replace(/\\/g, "\\\\");
  }
  // tip: parser should see escaped quotes, and it returns them as is
  return sqlStr.replace(/\\([^])/g, (found, char: string) => (
    char === "'" || char === "\"" ? found : found.replace(/\\/g, "\\\\")
  ));
};

export const loadFromSql = (
  sqlStr: string, config: Config, options?: SqlParseOption
): {tree: ImmutableTree | undefined, errors: string[], warnings: string[]} => {
  const extendedConfig = Utils.ConfigUtils.extendConfig(config, undefined, false);
  const meta: Meta = {
    errors: [], // mutable
    warnings: [], // mutable
    ...getStringSyntax(config, options),
    doubleQuotes: getDoubleQuotes(config, options),
    // tip: compiled, if `useConfigCompress` is used
    validationConfig: Utils.ConfigUtils.extendConfig(config, undefined, true),
    hasSameExponentials: hasSameExponentials(config, options),
    findColumn: (name) => findColumn(name, extendedConfig),
  };
  const conv = buildConv(extendedConfig, meta);
  let jsTree: JsonTree | undefined;
  let sqlAst: AST | undefined;
  let convertedObj: OutSelect | undefined;

  // Normalize
  if (!options?.database) {
    // todo
    options = { ...options, database: DEFAULT_DATABASE };
  }
  if (!sqlStr.startsWith("SELECT ")) {
    sqlStr = "SELECT * FROM t WHERE " + sqlStr;
  }

  const { sqlDialect } = config.settings;
  if (options.database?.toLowerCase() === "bigquery" || sqlDialect === "BigQuery") {
    sqlStr = replaceBigQueryTokens(sqlStr, sqlDialect ?? "BigQuery");
  }
  sqlStr = hideEscapeSequences(sqlStr, meta.sqlDialect);
  const marked = markNumbers(sqlStr, options);
  sqlStr = marked.sqlStr;
  meta.numberMark = marked.numberMark;
  meta.markedSql = marked.sqlStr;

  const sqlParser = new NodeSqlParser();
  try {
    sqlAst = sqlParser.astify(sqlStr, options) as AST;
    logger.debug("sqlAst:", sqlAst);
  } catch (exc) {
    const e = exc as Error;
    meta.errors.push(e.message);
  }

  if (sqlAst) {
    convertedObj = processAst(sqlAst, meta);
    logger.debug("convertedObj:", convertedObj, meta);
    meta.convertedObj = convertedObj;

    jsTree = convertToTree(convertedObj?.where ?? convertedObj?.select, conv, extendedConfig, meta, undefined, true) as JsonTree;
    logger.debug("jsTree:", jsTree);
  }

  const immTree = jsTree ? Utils.Import.loadTree(jsTree) : undefined;

  return {
    tree: immTree,
    errors: meta.errors,
    warnings: meta.warnings,
  };
};

// export const _loadFromSqlAndPrintErrors = (sqlStr: string, config: Config): ImmutableTree => {
//   const {tree, errors} = loadFromSql(sqlStr, config);
//   if (errors.length)
//     console.warn("Errors while importing from SQL:", errors);
//   return tree;
// };

// todo: 
// funcs: LENGTH("sql"), LCASE(""), CONCAT("1", "2"), CONCAT_WS(",", "1", "2"), SUBSTRING("", 1, 1), SUBSTR(), ADDDATE/DATEADD
// json funcs: JSON_VALUE(a, "$.info.address.town")
// CASE mode: https://www.w3schools.com/sql/sql_case.asp
// 
