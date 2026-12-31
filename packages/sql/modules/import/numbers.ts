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

// Strings, quoted names, comments, words, decimals
const TOKENS = /'(?:\\[^]|[^\\'])*'|"(?:\\[^]|[^\\"])*"|`[^`]*`|--[^\n]*|\/\*[^]*?\*\/|[a-z_$][\w$]*|(\d*\.\d+)/gi;

// Parser rounds long decimals, eg. 1.50000000000000000001 -> "1.50000000000000000000".
// Returns decimals that lose precision, by the result of rounding
export const findRoundedDecimals = (sqlStr: string): Record<string, string> => {
  const res: Record<string, string> = {};
  for (const [, decimal] of sqlStr.matchAll(TOKENS)) {
    const fractionLen = decimal?.split(".")[1].length;
    // tip: parser can't process decimals with more than 100 digits
    if (decimal && fractionLen <= 100 && !isSameValue(decimal, Number(decimal))) {
      res[Number(decimal).toFixed(fractionLen)] = decimal;
    }
  }
  return res;
};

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
  const num = Number(value) + 0; // -0 -> 0
  let literal = String(value);
  if (typeof value === "string" && isInteger(literal) && Math.abs(num) < Number.MAX_SAFE_INTEGER) {
    literal += "."; // tip: Parser returns "5" for `5.`
  }
  literal = literal.replace(/[\d.]+/, found => meta.roundedDecimals?.[found] ?? found);
  if (!isSameValue(literal, num)) {
    meta.errors.push(`Number ${literal} can't be imported without losing precision`);
    return undefined;
  }
  const res = String(num);
  if (!meta.hasSameExponentials && isExponential(literal) !== isExponential(res)) {
    meta.errors.push(getChangedNumberError(literal, res));
    return undefined;
  }
  return {
    valueType: "number",
    value: num,
    // tip: 1.0 and 1 are equal, but not always interchangeable. It should be checked where the number is used
    ...(isInteger(literal) !== isInteger(res) ? { numberLiteral: literal } : {}),
  };
};
