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
  const res = SqlString.escape(val);
  if (sqlDialect === "BigQuery" && typeof val === "string") {
    // \0 and \Z are not valid in BigQuery
    return res.replace(/\\([^])/g, (found, char) => ({ "0": "\\x00", "Z": "\\x1a" }[char] ?? found));
  }
  return res;
};

const SQL_UNESCAPE_MAP = { "0": "\0", "b": "\b", "t": "\t", "n": "\n", "r": "\r", "Z": "\x1a" };

// https://cloud.google.com/bigquery/docs/reference/standard-sql/lexical#escape_sequences
const BIGQUERY_UNESCAPE_MAP = { "a": "\x07", "b": "\b", "f": "\f", "n": "\n", "r": "\r", "t": "\t", "v": "\v" };
const BIGQUERY_ESCAPE_REGEX = /\\(?:([0-7]{3})|[xX]([0-9a-fA-F]{2})|u([0-9a-fA-F]{4})|U([0-9a-fA-F]{8})|([abfnrtv\\?"'`]))/g;

const unescapeBigQueryStr = (val) => {
  // tip: unknown sequences are not valid, so keep them as is
  return val.replace(BIGQUERY_ESCAPE_REGEX, (found, oct, hex, u4, u8, char) => {
    if (char) {
      return BIGQUERY_UNESCAPE_MAP[char] ?? char;
    }
    const code = oct ? parseInt(oct, 8) : parseInt(hex ?? u4 ?? u8, 16);
    return code <= 0x10FFFF ? String.fromCodePoint(code) : found;
  });
};

// Opposite to `escapeStr`
// `val` is a content of string literal without wrapping quotes
SqlString.unescapeStr = (val, sqlDialect = undefined, quote = "'") => {
  if (typeof val !== "string") {
    return val;
  }
  if (sqlDialect === "PostgreSQL") {
    return val.split(quote + quote).join(quote);
  }
  if (sqlDialect === "BigQuery") {
    return unescapeBigQueryStr(val);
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

// Returns true for `(a)`, `((a) AND (b))`, but false for `(a) AND (b)`
const isWrappedWithBrackets = (v) => {
  if (v[0] !== "(" || v[v.length - 1] !== ")") {
    return false;
  }
  // Ignore brackets inside string literals.
  // tip: \ can be an escape char or a regular char, it depends on format. If not sure, better to have redundant brackets
  return [
    /'(?:[^'\\]|\\[^])*'|"(?:[^"\\]|\\[^])*"/g,
    /'[^']*'|"[^"]*"/g,
  ].every(stringRegex => {
    const str = v.replace(stringRegex, "");
    let depth = 0;
    for (let i = 0; i < str.length; i++) {
      if (str[i] === "(") {
        depth++;
      } else if (str[i] === ")") {
        depth--;
      }
      if (depth <= 0) {
        // first bracket is closed
        return depth === 0 && i === str.length - 1;
      }
    }
    return false;
  });
};

export const wrapWithBrackets = (v) => {
  if (v == undefined)
    return v;
  if (typeof v === "string" && isWrappedWithBrackets(v)) {
    // already wrapped
    return v;
  }
  return "(" + v + ")";
};
