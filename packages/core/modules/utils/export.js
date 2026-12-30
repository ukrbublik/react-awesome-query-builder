import SqlStringOrig from "sqlstring";

// @deprecated Use dedicated utils instead
export { mongoEmptyValue } from "./mongoUtils";
export { spelEscape, spelFixList, spelFormatConcat, spelImportConcat } from "./spelUtils";

// todo: move to sqlUtils
export const SqlString = SqlStringOrig;

SqlString.trim = (val) => {
  if (val?.charAt(0) == "'")
    return val.substring(1, val.length-1);
  else
    return val;
};

SqlString.canEscapeStr = (val, sqlDialect = undefined) => {
  return !(sqlDialect === "PostgreSQL" && typeof val === "string" && val.includes("\0"));
};

// Escapes value to be used as SQL literal
// Can throw, see `canEscapeStr`
SqlString.escapeStr = (val, sqlDialect = undefined) => {
  if (sqlDialect === "PostgreSQL" && typeof val === "string") {
    // With `standard_conforming_strings` (on by default) \ is a regular char, and only ' should be escaped (doubled)
    // Char with code zero can't be represented
    // https://www.postgresql.org/docs/current/sql-syntax-lexical.html#SQL-SYNTAX-STRINGS
    if (!SqlString.canEscapeStr(val, sqlDialect)) {
      throw new Error("PostgreSQL doesn't support character with code zero in strings");
    }
    return "'" + val.replace(/'/g, "''") + "'";
  }
  return SqlString.escape(val);
};

const SQL_UNESCAPE_MAP = { "0": "\0", "b": "\b", "t": "\t", "n": "\n", "r": "\r", "Z": "\x1a" };

// Opposite to `escapeStr`
// `val` is a content of string literal without wrapping quotes
SqlString.unescapeStr = (val, sqlDialect = undefined, quote = "'") => {
  if (typeof val !== "string") {
    return val;
  }
  if (sqlDialect === "PostgreSQL") {
    return val.split(quote + quote).join(quote);
  }
  return val.replace(/\\([^])|''|""/g, (found, char) => {
    if (char === undefined) {
      return found === quote + quote ? quote : found;
    }
    // tip: \% and \_ are not changed, they make sense only for LIKE
    // https://dev.mysql.com/doc/refman/8.4/en/string-literals.html
    return char === "%" || char === "_" ? found : (SQL_UNESCAPE_MAP[char] ?? char);
  });
};

// `pattern` is a LIKE pattern without leading/trailing %, already processed with `unescapeStr`
SqlString.unescapeLike = (pattern, _sqlDialect = undefined) => {
  if (typeof pattern !== "string") {
    return pattern;
  }
  return pattern.replace(/\\([^])/g, "$1");
};

// Returns SQL literal with LIKE pattern
SqlString.escapeLike = (val, any_start = true, any_end = true, sqlDialect = undefined) => {
  if (typeof val !== "string") {
    return val;
  }
  // LIKE has its own level of escaping with \
  let pattern = val.replace(/[%_\\]/g, "\\$&");
  // wrap with % for LIKE
  pattern = (any_start ? "%" : "") + pattern + (any_end ? "%" : "");
  const res = SqlString.escapeStr(pattern, sqlDialect);
  if (sqlDialect === "PostgreSQL" || sqlDialect === "BigQuery") {
    // https://cloud.google.com/bigquery/docs/reference/standard-sql/operators#like_operator
    return res;
  }
  // MySQL treats \% same as \\% (and \_ same as \\_), so use shorter form
  return res.replace(/\\\\([%_])/g, "\\$1");
};

export const sqlEmptyValue = (fieldDef) => {
  let v = "''";
  const type = fieldDef?.type;
  if (type == "date") {
    //todo: support other SQL dialects?  0001-01-01 for oracle, 1970-01-01 for timestamp
    v = "'0000-00-00'";
  } else if (type == "datetime") {
    v = "'0000-00-00 00:00'";
  } else if (type == "time") {
    v = "'00:00'";
  } else if (type == "number") {
    v = "0";
  }
  return v;
};

export const stringifyForDisplay = (v) => (v == null ? "NULL" : v.toString());

export const wrapWithBrackets = (v) => {
  if (v == undefined)
    return v;
  if (v?.[0] === "(" && v?.[v?.length - 1] === ")") {
    // already wrapped
    return v;
  }
  return "(" + v + ")";
};
