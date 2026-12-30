import * as configs from "../support/configs";
import * as inits from "../support/inits";
import {export_checks} from "../support/utils";


describe("query with switch-case", () => {

  describe("2 cases and 1 default", () => {
    export_checks([configs.with_all_types, configs.with_cases], inits.spel_with_cases, "SpEL", {
      "spel": "(str == '222' ? 'is_string' : (num == 4 ? 'is_number' : 'unknown'))",
      logic:
        {"if": [
          {"==":[{"var":"str"},"222"]},
          "is_string",
          {"if": [
            {"==":[{"var":"num"},4]},
            "is_number",
            "unknown"
          ]}
        ]}
    });

    export_checks([configs.with_all_types, configs.with_cases], inits.with_cases, undefined, {
      "spel": "(str == '222' ? 'is_string' : (num == 4 ? 'is_number' : 'unknown'))",
    });

    export_checks([configs.with_all_types, configs.with_cases], inits.sql_with_cases, "SQL", {
      "spel": "(str == '222' ? 'is_string' : (num == 4 ? 'is_number' : 'unknown'))",
    });
  });

  describe("cases that can't be imported from SQL", () => {
    const configFns = [configs.with_all_types, configs.with_cases];
    const likeError = "Can't import LIKE pattern 'abc'. Supported patterns: '%text%', 'text%', '%text'";
    const funcErrors = ["Unexpected func: FOO()", "Unexpected arg: FOO()"];
    const listErrors = ["Only list of values of one type is supported, but got (yellow, FOO())"];
    const cases: Array<[string, string[]]> = [
      ["IF(str LIKE 'abc', 'yes', 'no')", [likeError]],
      ["IF(NOT (str LIKE 'abc'), 'yes', 'no')", [likeError]],
      ["IF(num = 1, 'one', IF(str LIKE 'abc', 'yes', 'no'))", [likeError]],
      ["IF(str LIKE 'abc', 'yes', IF(num = 1, 'one', 'no'))", [likeError]],
      ["IF(str LIKE 'abc' OR (str LIKE 'abc' AND str LIKE 'abc'), 'yes', 'no')", [likeError, likeError, likeError]],
      ["IF(num = FOO(1), 'yes', 'no')", funcErrors],
      ["IF(NOT (num = FOO(1)), 'yes', 'no')", funcErrors],
      ["IF(num BETWEEN FOO(1) AND 5, 'yes', 'no')", funcErrors],
      ["IF(color IN ('yellow', FOO(1)), 'yes', 'no')", listErrors],
      ["IF(num = 1, FOO(1), 'no')", funcErrors],
      ["IF(num = 1, 'yes', FOO(1))", funcErrors],
      ["IF(num = -num, 'yes', 'no')", ["Unexpected unary operator -"]],
      ["IF(num = 1 AND num = -num, 'yes', 'no')", ["Unexpected unary operator -"]],
      ["IF(num = 1 OR num = FOO(1), 'yes', 'no')", funcErrors],
      ["IF(num = 1, CAST(2 AS CHAR), CAST(3 AS CHAR))", ["Unexpected logic type cast", "Unexpected logic type cast"]],
      ["IF(num = 1, 'yes', IF(num = 2, CAST(2 AS CHAR), 'no'))", ["Unexpected logic type cast"]],
      ["IF(color IN ('yellow', CAST('green' AS CHAR)), 'yes', 'no')", ["Unexpected logic type cast"]],
      ["IF(num = 1)", ["Function IF should have 3 arguments, but got 1"]],
    ];
    for (const [sql, errors] of cases) {
      describe(sql, () => {
        // entire expression is skipped
        export_checks(configFns, `SELECT ${sql}`, "SQL", { spel: undefined, logic: undefined }, errors);
      });
    }
  });

  describe("1 case and 1 default", () => {
    export_checks([configs.with_all_types, configs.with_cases], inits.spel_with_cases_simple, "SpEL", {
      logic:
        {
          "if": [
            {"==": [{"var": "str"}, "222"]},
            "foo",
            "bar"
          ]
        }
    });

    export_checks([configs.with_all_types, configs.with_cases, configs.with_case_value_field_text], inits.spel_with_cases_vars, "SpEL", {
      logic: inits.with_cases_vars,
      spel: inits.spel_with_cases_vars,
    });

    export_checks([configs.with_all_types, configs.with_cases], inits.with_cases_simple, "JsonLogic", {
      spel: "(str == '222' ? 'foo' : 'bar')"
    });

    export_checks([configs.with_all_types, configs.with_cases, configs.with_case_value_field_text], inits.with_cases_vars, "JsonLogic", {
      spel: inits.spel_with_cases_vars,
      logic: inits.with_cases_vars
    });
  });

  describe("1 default case with field", () => {
    export_checks([configs.with_all_types, configs.with_cases, configs.with_case_value_field_text], inits.spel_with_default_case_field, "SpEL", {
      logic: inits.with_default_case_field,
      spel: inits.spel_with_default_case_field,
    });

    export_checks([configs.with_all_types, configs.with_cases, configs.with_case_value_field_text], inits.with_default_case_field, "JsonLogic", {
      logic: inits.with_default_case_field,
      spel: inits.spel_with_default_case_field,
    });
  });

  describe("1 default case with func", () => {
    export_checks([configs.with_all_types, configs.with_cases, configs.with_funcs, configs.with_case_value_field_text], inits.spel_with_default_case_func, "SpEL", {
      logic: inits.with_default_case_func,
      spel: inits.spel_with_default_case_func,
    });

    export_checks([configs.with_all_types, configs.with_cases, configs.with_funcs, configs.with_case_value_field_text], inits.with_default_case_func, "JsonLogic", {
      logic: inits.with_default_case_func,
      spel: inits.spel_with_default_case_func,
    });
  });

  describe("with concat in value", () => {
    export_checks([configs.with_all_types, configs.with_concat_case_value, configs.with_cases], inits.spel_with_cases_and_concat, "SpEL", {
      "spel": "(str == '222' ? foo : foo + bar)"
    });
  });

});
