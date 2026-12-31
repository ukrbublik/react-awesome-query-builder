import { Config, Func, FuncValue, RuleValue, SimpleValue, SqlDialect, SqlImportFunc, ValueSource } from "@react-awesome-query-builder/core";
import type {
  ExpressionValue, ExprList, LocationRange, ValueExpr,
} from "node-sql-parser";

declare module "node-sql-parser" {
  export interface BaseExpr {
    parentheses?: boolean;
    collate?: object | null; // for column, function, expression in parentheses
    suffix?: { collate?: object | null } | null; // for value
  }
  export interface Select {
    set_op?: string;
    collate?: object | null;
  }
  export interface BinaryExpr extends BaseExpr {
    type: "binary_expr";
    operator: string;
    left: Logic;
    right: Logic;
    loc?: LocationRange;
  }
  export interface ConjExpr extends BaseExpr {
    type: "binary_expr";
    operator: "AND" | "OR";
    left: Logic;
    right: Logic;
    loc?: LocationRange;
  }
  export interface UnaryExpr extends BaseExpr {
    type: "unary_expr";
    operator: string;
    expr: Logic;
  }
  // Name with several parts can be parsed as a chain of operators "." with names as operands
  export type NameExpr = string | { value: unknown, type?: string } | { type: "binary_expr", operator: string, left: NameExpr, right: NameExpr };
  // Not all fields are described in types of the parser
  export interface ColumnRefExt {
    db?: NameExpr | null;
    schema?: NameExpr | null;
    table?: NameExpr | null;
    column: string | { expr: NameExpr, offset?: unknown[] } | { value: unknown, type?: string };
    subFields?: NameExpr[]; // for BigQuery
    array_index?: unknown[] | null;
  }
  export type AnyExpr = BinaryExpr | ConjExpr | UnaryExpr | ExprList;
  export type Logic = AnyExpr | ExpressionValue;
}

export interface Conv {
  conjunctions: Record<string, string>;
  operators: Record<string, string[]>;
  opFuncs: Record<string, SqlImportFunc[]>;
  valueFuncs: Record<string, SqlImportFunc[]>;
}

// Databases with own rules for escape sequences in string literals. Can be used only for import
export type StringDialect = SqlDialect | "Snowflake" | "Hive" | "Redshift";

// How to treat "abc": as a name, as a string, or as a name if there is such column (otherwise as a string)
export type DoubleQuotes = "name" | "string" | "nameOrString";

export interface Meta {
  // out meta
  errors: string[];
  warnings: string[];
  convertedObj?: OutSelect;

  // call meta
  sqlDialect?: StringDialect; // defines how string literals are escaped
  noLikeEscape?: boolean; // true if there is no default escape char for LIKE
  hasLikeBrackets?: boolean; // true if LIKE supports [abc], [^abc]
  doubleQuotes?: DoubleQuotes;
  findColumn?: (name: string) => string | undefined; // returns path to the field in config
  validationConfig?: Config;
  hasSameExponentials?: boolean; // true if 1.5e3 and 1500 are interchangeable
  numberMark?: string; // see `markNumbers`
  hasTrailingPoints?: boolean; // true if parser supports literals like `5.`
  opKey?: string;
  funcKey?: string;
  widgetKey?: string;
  outType?: "op" | "func" | "value";
}

export interface OutLogic  {
  parentheses?: boolean;
  not?: boolean;
  conj?: string;
  children?: OutLogic[];
  ternaryChildren?: [OutLogic | undefined, OutLogic][];
  field?: string;
  table?: string;
  fieldParts?: string[]; // full name, eg. ["schema", "table", "field"] or ["table", "struct", "field"]
  value?: any;
  values?: any[]; // for expr_list
  valueType?: /* ValueExpr["type"] */ string;
  numberLiteral?: string; // if value is integer, but literal is not, eg. "1.0", "1e3"
  oneValueType?: string;
  operator?: string;
  func?: string;
  _type?: string;
  unit?: string;
}

export interface OutSelect {
  where?: OutLogic;
  select?: OutLogic;
}

///////

export interface ValueObj {
  valueType?: string;
  value: RuleValue;
  valueSrc: ValueSource;
  valueError?: string;
  _maybeValueType?: string;
  _numberLiteral?: string; // see `OutLogic.numberLiteral`
}

export type FuncArgsObj = Record<string, ValueObj>;
export interface FuncWithArgsObj {
  func: string;
  funcConfig?: Func | null;
  args: FuncArgsObj;
}
export interface OperatorObj {
  operator: string;
  children: Array<any>;
  operatorOptions?: Record<string, any>;
  error?: string;
}
