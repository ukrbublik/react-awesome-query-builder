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

SqlString.unescapeLike = (val, sqlDialect = undefined) => {
  if (typeof val !== "string") {
    return val;
  }
  let res = val;
  // unescape % and _
  if (sqlDialect === "BigQuery") {
    // https://cloud.google.com/bigquery/docs/reference/standard-sql/operators#like_operator
    res = res.replace(/\\\\([%_])/g, "$1");
  } else {
    res = res.replace(/\\([%_])/g, "$1");
  }
  return res;
};

SqlString.escapeLike = (val, any_start = true, any_end = true, sqlDialect = undefined) => {
  if (typeof val !== "string") {
    return val;
  }
  // normal escape
  let res = SqlString.escape(val);
  // unwrap ''
  res = SqlString.trim(res);
  // escape % and _
  if (sqlDialect === "BigQuery") {
    // https://cloud.google.com/bigquery/docs/reference/standard-sql/operators#like_operator
    res = res.replace(/[%_\\]/g, "\\\\$&");
  } else {
    res = res.replace(/[%_]/g, "\\$&");
  }
  // wrap with % for LIKE
  res = (any_start ? "%" : "") + res + (any_end ? "%" : "");
  // wrap ''
  res = "'" + res + "'";
  return res;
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
