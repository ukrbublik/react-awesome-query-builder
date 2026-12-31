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
// Parser supports literals like `5.` only for these databases
const TRAILING_POINT_DATABASES = ["mysql", "mariadb", "sqlite"];

const getTokensRegex = (database: string): RegExp => new RegExp([
  /(\$\w*\$)[^]*?\1/, // string like $$abc$$, $a$abc$a$
  /'(?:\\[^]|[^\\'])*'/, // string
  // name (like t.1e3), or string in double quotes
  ...(database === "transactsql" ? [/\[[^\]]*\](?:\.[\w$\u0080-\uffff]+)*/] : []),
  /(?:"(?:\\[^]|[^\\"])*"|`[^`]*`|[a-z_$\u0080-\uffff][\w$\u0080-\uffff]*)(?:\.[\w$\u0080-\uffff]+)*/,
  /--[^\n]*|\/\*[^]*?\*\//,
  ...(HASH_COMMENT_DATABASES.includes(database) ? [/#[^\n]*/] : []),
  ...(SLASH_COMMENT_DATABASES.includes(database) ? [/\/\/[^\n]*/] : []),
  /(\d+)(e[+-]?\d+)(?![\w$.\u0080-\uffff])/, // 1e3
  /(\d*\.\d+)(e[+-]?\d+)?/, // 1.5, 1.5e3
  // 9007199254740993, -9007199254740993. For SQLite there can be no space before the next word
  database === "sqlite" ? /(-?\d{16,})(?![\d.]|e[+-]?\d)/ : /(-?\d{16,})(?![\w$.\u0080-\uffff])/,
  /(\d+\.)(?![\d.]|e[+-]?\d)/, // 5.
].map(r => r.source).join("|"), "gi");

// Decimals with up to 15 digits and a point are not rounded by parser
const MAX_EXACT_LENGTH = 16;

// Parser returns the text of a literal only if it has both a fraction and an exponent, like 1.5e3. Otherwise:
// - long decimals are rounded, eg. 1.50000000000000000001 -> "1.50000000000000000000"
// - decimals with more than 100 digits cause an error
// - for MySQL 1e3 is returned as a name
// - the point is lost in literals like `5.`
// - big negative integers are rounded, eg. -9007199254740993 -> -9007199254740992
// So add the missing part to such literals. It's removed in `restoreNumbers`
export const markNumbers = (sqlStr: string, options?: SqlParseOption): Required<Pick<Meta, "numberMark" | "hasTrailingPoints">> & { sqlStr: string } => {
  let numberMark = "000000000000";
  while (sqlStr.includes(numberMark)) {
    numberMark += "0"; // should be unique
  }
  const database = (options?.database ?? "").toLowerCase();
  const hasTrailingPoints = TRAILING_POINT_DATABASES.includes(database);
  const marked = sqlStr.replace(getTokensRegex(database), (
    found: string, _tag?: string, int?: string, intExp?: string, decimal?: string, decimalExp?: string, bigInt?: string, intWithPoint?: string
  ) => {
    if (int) {
      return `${int}.${numberMark}${intExp}`;
    }
    if (decimal && !decimalExp && decimal.length > MAX_EXACT_LENGTH) {
      return `${decimal}e+${numberMark}`;
    }
    // tip: Positive integers are marked only to distinguish them from literals like `9007199254740993.`
    if (bigInt && (hasTrailingPoints || bigInt.startsWith("-"))) {
      return `${bigInt}.${numberMark}e-${numberMark}`;
    }
    if (intWithPoint && hasTrailingPoints) {
      return `${intWithPoint}${numberMark}e+${numberMark}`;
    }
    return found;
  });
  return { sqlStr: marked, numberMark, hasTrailingPoints };
};

// tip: Decimal rounded by parser can contain same digits as `numberMark`, but it doesn't have an exponent, unlike the marked one
export const restoreNumbers = (str: string, { numberMark: mark }: Meta): string => (
  mark && str.includes(mark)
    ? str.replace(new RegExp(`(\\.)${mark}e\\+${mark}|\\.${mark}e-${mark}|e\\+${mark}|\\.${mark}(?=e[+-]?\\d)`, "gi"), "$1")
    : str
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

// tip: Parser returns small integers as numbers, but decimals and big numbers as strings.
// Type is "bigint" if `value` is the text of the literal, otherwise it can be changed by parser
export const processNumber = (value: number | string, type: string, meta: Meta): OutLogic | undefined => {
  const parsed = String(value);
  let literal = restoreNumbers(parsed, meta);
  const num = Number(literal) + 0; // -0 -> 0
  const isMarked = literal !== parsed;
  // tip: If a long number was not found by `markNumbers`, it could be rounded by parser, or the point could be lost
  const isRounded = !isMarked && (
    typeof value === "number" ? !Number.isSafeInteger(value)
      : type === "number" ? isExponential(parsed) || parsed.replace("-", "").length > MAX_EXACT_LENGTH
        : isInteger(parsed) && !!meta.hasTrailingPoints
  );
  if (!isMarked && type === "number" && typeof value === "string" && isInteger(literal)) {
    literal += "."; // tip: Parser returns "5" for `5.`
  }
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
