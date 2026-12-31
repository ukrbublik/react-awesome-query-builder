import type { Config } from "@react-awesome-query-builder/core";
import type { Option as SqlParseOption } from "node-sql-parser";
import type { Meta, OutLogic } from "./types";

// Numbers are exported with `String(num)`, so a literal can be imported only if this text has the same meaning.

// Databases where 1.5e3 is an exact number, or where 1.5 is an approximate number too.
// In other databases (like MySQL) comparison of a DECIMAL column with 1.5e3 is approximate, but with 1500 is not
const DATABASES_WITH_SAME_EXPONENTIALS = ["postgresql", "sqlite", "bigquery"];

export const hasSameExponentials = (config: Config, options?: SqlParseOption): boolean => {
  const { sqlDialect } = config.settings;
  return sqlDialect ? sqlDialect !== "MySQL"
    : DATABASES_WITH_SAME_EXPONENTIALS.includes((options?.database ?? "postgresql").toLowerCase());
};

// Comments that are supported by the parser only for some databases
const HASH_COMMENT_DATABASES = ["mysql", "mariadb", "sqlite", "bigquery", "hive", "db2", "athena"];
const SLASH_COMMENT_DATABASES = ["snowflake", "trino"];

const getTokensRegex = (database: string): RegExp => new RegExp([
  /'(?:\\[^]|[^\\'])*'/, // string
  /(?:"(?:\\[^]|[^\\"])*"|`[^`]*`|[a-z_$][\w$]*)(?:\.[\w$]+)*/, // name (like t.1e3), or string in double quotes
  /--[^\n]*|\/\*[^]*?\*\//,
  ...(HASH_COMMENT_DATABASES.includes(database) ? [/#[^\n]*/] : []),
  ...(SLASH_COMMENT_DATABASES.includes(database) ? [/\/\/[^\n]*/] : []),
  /(\d+)(e[+-]?\d+)(?![\w$.])/, // 1e3
  /(\d*\.\d+)(e[+-]?\d+)?/, // 1.5, 1.5e3
].map(r => r.source).join("|"), "gi");

// Decimals with up to 15 digits and a point are not rounded by parser
const MAX_EXACT_LENGTH = 16;

// Parser returns the text of a literal only if it has both a fraction and an exponent, like 1.5e3. Otherwise:
// - long decimals are rounded, eg. 1.50000000000000000001 -> "1.50000000000000000000"
// - decimals with more than 100 digits cause an error
// - for MySQL 1e3 is returned as a name
// So add the missing part to such literals. It's removed in `restoreNumbers`
export const markNumbers = (sqlStr: string, options?: SqlParseOption): { sqlStr: string, numberMark: string } => {
  let numberMark = "000000000000";
  while (sqlStr.includes(numberMark)) {
    numberMark += "0"; // should be unique
  }
  const regex = getTokensRegex((options?.database ?? "").toLowerCase());
  const marked = sqlStr.replace(regex, (found: string, int?: string, intExp?: string, decimal?: string, decimalExp?: string) => {
    if (int) {
      return `${int}.${numberMark}${intExp}`;
    }
    if (decimal && !decimalExp && decimal.length > MAX_EXACT_LENGTH) {
      return `${decimal}e+${numberMark}`;
    }
    return found;
  });
  return { sqlStr: marked, numberMark };
};

export const restoreNumbers = (str: string, { numberMark }: Meta): string => (
  numberMark && str.includes(numberMark) ? str.split(`e+${numberMark}`).join("").split(`.${numberMark}`).join("") : str
);

// "-0150.20e3" -> "-1502e2"
const normalizeNumber = (literal: string): string => {
  const [mantissa, exponent = "0"] = literal.toLowerCase().split("e");
  const [int, fraction = ""] = mantissa.replace(/^[+-]/, "").split(".");
  const digits = (int + fraction).replace(/^0+/, "");
  let end = digits.length;
  while (digits[end - 1] === "0") {
    end--;
  }
  if (!end) {
    return "0";
  }
  const sign = mantissa.startsWith("-") ? "-" : "";
  return `${sign}${digits.slice(0, end)}e${Number(exponent) - fraction.length + digits.length - end}`;
};

const isSameValue = (literal: string, num: number): boolean => (
  Number.isFinite(num) && normalizeNumber(literal) === normalizeNumber(String(num))
);

const isInteger = (literal: string): boolean => /^[+-]?\d+$/.test(literal);
const isExponential = (literal: string): boolean => /e/i.test(literal);

export const getChangedNumberError = (literal: string, num: number | string): string => (
  `Number ${literal} can't be imported, because it would be changed to ${num}`
);

// tip: Parser returns small integers as numbers, but decimals and big numbers as strings
export const processNumber = (value: number | string, meta: Meta): OutLogic | undefined => {
  let literal = restoreNumbers(String(value), meta);
  const num = Number(literal) + 0; // -0 -> 0
  if (typeof value === "string" && isInteger(literal) && Math.abs(num) < Number.MAX_SAFE_INTEGER) {
    literal += "."; // tip: Parser returns "5" for `5.`
  }
  // tip: If a long decimal was not found by `markNumbers`, it could be rounded by parser
  const isRounded = literal === value && !isExponential(literal) && literal.includes(".") && literal.replace(/^[+-]/, "").length > MAX_EXACT_LENGTH;
  if (isRounded || !isSameValue(literal, num)) {
    meta.errors.push(`Number ${literal} can't be imported without losing precision`);
    return undefined;
  }
  const res = String(num);
  const isTypeChanged = isInteger(literal) !== isInteger(res);
  // tip: Comparison with a big decimal can be approximate, even if it's integral.
  // Eg. in SQLite 1000000000000000100.0 is equal to integer 1000000000000000128
  if (!meta.hasSameExponentials && isExponential(literal) !== isExponential(res) || isTypeChanged && !Number.isSafeInteger(num)) {
    meta.errors.push(getChangedNumberError(literal, res));
    return undefined;
  }
  return {
    valueType: "number",
    value: num,
    // tip: 1.0 and 1 are equal, but not always interchangeable. It should be checked where the number is used
    ...(isTypeChanged ? { numberLiteral: literal } : {}),
  };
};
