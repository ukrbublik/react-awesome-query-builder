import * as configs from "../support/configs";
import * as inits from "../support/inits";
import { with_qb_skins, export_checks, load_tree } from "../support/utils";
import { expect } from "chai";
import { Utils, BasicConfig } from "@react-awesome-query-builder/ui";


describe("query with conjunction", () => {
  describe("import", () => {
    it("should work with simple value of JsonLogic format", async () => {
      await with_qb_skins(configs.with_number_and_string, inits.with_number_and_string, "JsonLogic", (qb) => {
        expect(qb.find(".query-builder")).to.have.length(1);
      });
    });
  });

  describe("should handle OR with 2 rules", () => {
    export_checks(configs.with_number_and_string, inits.with_number_and_string, "JsonLogic", {
      query: '(num < 2 || login == "ukrbublik")',
      queryHuman: "(Number < 2 OR login = ukrbublik)",
      sql: "(num < 2 OR login = 'ukrbublik')",
      mongo: {
        "$or": [
          { "num": {"$lt": 2} },
          { "login": "ukrbublik" }
        ]
      },
      logic: {
        "or": [
          {
            "<": [ {"var": "num"}, 2 ]
          }, {
            "==": [ {"var": "login"}, "ukrbublik" ]
          }
        ]
      },
      elasticSearch: {
        "bool": {
          "should": [
            {
              "range": {
                "num": {
                  "lt": "2"
                }
              }
            },
            {
              "term": {
                "login": "ukrbublik"
              }
            }
          ]
        }
      },
      elasticSearch7: {
        "bool": {
          "should": [
            {
              "range": {
                "num": {
                  "lt": "2"
                }
              }
            },
            {
              "term": {
                "login": {
                  "value": "ukrbublik"
                }
              }
            }
          ]
        }
      },
    });
  });

  describe("can use reversed op", () => {
    export_checks([configs.with_number_and_string, configs.without_less_format], inits.with_less, "JsonLogic", {
      "query": "!(num >= 2)",
      "queryHuman": "NOT (Number >= 2)",
      "sql": "NOT(num >= 2)",
      "spel": "!(num >= 2)",
    });
  });

  describe("should handle OR with 2 rules with NOT", () => {
    describe("reverseOperatorsForNot == false", () => {
      export_checks(configs.with_number_and_string, inits.with_not_number_and_string, "JsonLogic", {
        "query": "NOT (num < 2 || login == \"ukrbublik\")",
        "queryHuman": "NOT (Number < 2 OR login = ukrbublik)",
        "sql": "NOT (num < 2 OR login = 'ukrbublik')",
        "mongo": {
          "$nor": [{
            "$or": [
              {
                "num": {
                  "$lt": 2
                }
              },
              {
                "login": "ukrbublik"
              }
            ]
          }]
        },
        "logic": {
          "!": {
            "or": [
              {
                "<": [ {"var": "num"}, 2 ]
              }, {
                "==": [ {"var": "login"}, "ukrbublik" ]
              }
            ]
          }
        },
        "elasticSearch": {
          "bool": {
            "must_not": [
              {
                "range": {
                  "num": {
                    "lt": "2"
                  }
                }
              },
              {
                "term": {
                  "login": "ukrbublik"
                }
              }
            ]
          }
        },
        "spel": "!(num < 2 || login == 'ukrbublik')",
      });
    });

    describe("reverseOperatorsForNot == true and canShortMongoQuery == true", () => {
      export_checks([configs.with_number_and_string, configs.with_reverse_operators, configs.with_short_mongo_query], inits.with_not_number_and_string, "JsonLogic", {
        // should be same
        "spel": "!(num < 2 || login == 'ukrbublik')",
        "logic": {
          "!": {
            "or": [
              {
                "<": [ {"var": "num"}, 2 ]
              }, {
                "==": [ {"var": "login"}, "ukrbublik" ]
              }
            ]
          }
        },
        // should be simplified
        "mongo": {
          "num": { "$gte": 2 },
          "login": { "$ne": "ukrbublik" },
        },
      }, []);
    });

    describe("reverseOperatorsForNot == true and canShortMongoQuery == false", () => {
      export_checks([configs.with_number_and_string, configs.with_reverse_operators, configs.without_short_mongo_query], inits.with_not_number_and_string, "JsonLogic", {
        "spel": "!(num < 2 || login == 'ukrbublik')",
        "mongo": {
          "$and": [
            { "num": { "$gte": 2 } },
            { "login": { "$ne": "ukrbublik" } }
          ]
        },
      }, []);
    });

    describe("exportPreserveGroups == true", () => {
      export_checks([configs.with_number_and_string, configs.with_export_preserve_groups], inits.with_not_number_and_string, "JsonLogic", {
        "spel": "!(num < 2 || login == 'ukrbublik')",
        "mongo": {
          "$nor": [{
            "$or": [
              { "num": { "$lt": 2 } },
              { "login": "ukrbublik" }
            ]
          }]
        },
      }, []);
    });

  });

  describe("should handle NOT with 1 rule", () => {
    describe("reverseOperatorsForNot == true", () => {
      export_checks([configs.with_number_and_string, configs.with_reverse_operators], inits.spel_with_not, "SpEL", {
        // will convert `!(num == 2)` to `num != 2`
        spel: "num != 2"
      });
    });

    describe("reverseOperatorsForNot == false", () => {
      export_checks(configs.with_number_and_string, inits.spel_with_not, "SpEL", {
        spel: "!(num == 2)"
      });
    });
  });

  describe("should keep brackets around groups which start and end with brackets", () => {
    const configFns = [configs.with_number_and_string];
    const and = "((num = 1 OR num = 2) AND (num = 2 OR num = 3))";
    for (const [sql, spel, query] of [
      [
        `NOT ${and}`,
        "!((num == 1 || num == 2) && (num == 2 || num == 3))",
        "NOT ((num == 1 || num == 2) && (num == 2 || num == 3))",
      ],
      [
        "NOT ((num = 1 AND num = 2) OR (num = 2 AND num = 3))",
        "!((num == 1 && num == 2) || (num == 2 && num == 3))",
        "NOT ((num == 1 && num == 2) || (num == 2 && num == 3))",
      ],
      [
        "(num = 5 AND ((num = 1 AND num = 2) OR (num = 2 AND num = 3)))",
        "(num == 5 && ((num == 1 && num == 2) || (num == 2 && num == 3)))",
        "(num == 5 && ((num == 1 && num == 2) || (num == 2 && num == 3)))",
      ],
      [
        "(num = 5 OR NOT ((num = 1 OR num = 2) AND num = 4 AND (num = 2 OR num = 3)))",
        "(num == 5 || !((num == 1 || num == 2) && num == 4 && (num == 2 || num == 3)))",
        "(num == 5 || NOT ((num == 1 || num == 2) && num == 4 && (num == 2 || num == 3)))",
      ],
      // no redundant brackets
      ["NOT (num = 1 OR num = 2)", "!(num == 1 || num == 2)", "NOT (num == 1 || num == 2)"],
      ["NOT (num = 1)", "!(num == 1)", "NOT (num == 1)"],
    ]) {
      describe(sql, () => {
        export_checks(configFns, sql, "SQL", { sql, spel, query });
      });
      describe(spel, () => {
        export_checks(configFns, spel, "SpEL", { sql, spel, query });
      });
    }
  });

  describe("wrapWithBrackets", () => {
    const { wrapWithBrackets } = Utils.ExportUtils;
    for (const [str, expected] of [
      ["a", "(a)"],
      ["(a)", "(a)"],
      ["((a) AND (b))", "((a) AND (b))"],
      ["(a) AND (b)", "((a) AND (b))"],
      ["(a = ')(')", "(a = ')(')"],
      ["(a = \")(\")", "(a = \")(\")"],
      ["(a = '(') AND (b = ')')", "((a = '(') AND (b = ')'))"],
      ["(a = 'O''(') AND (b = ')')", "((a = 'O''(') AND (b = ')'))"],
      // \ can be an escape char or a regular char
      [String.raw`(a = '\'(') AND (b = ')')`, String.raw`((a = '\'(') AND (b = ')'))`],
      [String.raw`(a = '\') AND (b = '(' OR c = ')')`, String.raw`((a = '\') AND (b = '(' OR c = ')'))`],
      [undefined, undefined],
    ]) {
      it(`${str}`, () => {
        expect(wrapWithBrackets(str)).to.equal(expected);
      });
    }
  });

  describe("should keep NOT before a range in SpEL", () => {
    for (const [spel, expected] of [
      ["!(num >= 1 && num <= 5)"],
      ["(num == 2 && !(num >= 1 && num <= 5))"],
      ["(!(num >= 1 && num <= 5) || num == 2)"],
      ["(num == 2 && !(num < 1 || num > 5))"],
      ["(num == 2 && !(!(num >= 1 && num <= 5)))", "(num == 2 && (num >= 1 && num <= 5))"],
    ]) {
      describe(spel, () => {
        export_checks(configs.with_number_and_string, spel, "SpEL", { spel: expected ?? spel });
        export_checks([configs.with_number_and_string, configs.with_reverse_operators], spel, "SpEL", { spel: expected ?? spel });
      });
    }
  });

  describe("should not convert to a range if one of comparisons has NOT in SpEL", () => {
    for (const spel of [
      "(!(num >= 5) && !(num <= 2))",
      "(num >= 1 && !(num <= 5))",
      "(!(num < 1) || num > 5)",
      "(num == 2 || (num >= 1 && !(num <= 5)))",
    ]) {
      describe(spel, () => {
        export_checks(configs.with_number_and_string, spel, "SpEL", { spel });
      });
    }
  });

  describe("should keep NOT if reversed operator can't be used", () => {
    const with_restricted_operators = (BasicConfig) => ({
      ...BasicConfig,
      fields: {
        num: { type: "number", operators: ["equal", "between"] },
        str: { type: "text", operators: ["like"] },
        color: { type: "select", operators: ["select_any_in"], fieldSettings: { listValues: ["yellow", "green"] } },
        cars: {
          type: "!group",
          mode: "array",
          operators: ["equal", "some"],
          subfields: {
            year: { type: "number", operators: ["equal"] },
            vendor: { type: "text", operators: ["equal", "like"] },
          },
        },
      },
    });
    const without_not_operators = (BasicConfig) => {
      const { not_equal: _1, not_between: _2, ...operators } = BasicConfig.operators;
      return {
        ...BasicConfig,
        operators,
        fields: { num: { type: "number" } },
      };
    };
    const num = { "var": "num" };
    const str = { "var": "str" };
    const cars = { "var": "cars" };
    const year = { "var": "year" };
    const vendor = { "var": "vendor" };
    const carsCount = { "reduce": [ cars, { "+": [ 1, { "var": "accumulator" } ] }, 0 ] };

    const spelCases = [
      ["!(num == 2)"],
      ["(num == 2 && !(num == 3))"],
      ["(num < 1 || num > 5)", "!(num >= 1 && num <= 5)"],
    ];
    const spelCasesRestricted = [
      ["!(str.contains('a'))"],
      ["!(cars.size() == 2)"],
      ["!(cars.?[year == 1].size() == 2)"],
      ["cars.?[!(year == 1)].size() == 2"],
      ["cars.?[!(year == 1) && vendor == 'a'].size() > 0"],
    ];
    const jsonLogicCases = [
      [{ "!": { "==": [ num, 2 ] } }, "!(num == 2)"],
      [{ "and": [ { "==": [ num, 2 ] }, { "!": { "==": [ num, 3 ] } } ] }, "(num == 2 && !(num == 3))"],
      [{ "!": { "<=": [ 1, num, 5 ] } }, "!(num >= 1 && num <= 5)"],
    ];
    const jsonLogicCasesRestricted = [
      [{ "!": { "in": [ "a", str ] } }, "!(str.contains('a'))"],
      [{ "!": { "!": { "in": [ "a", str ] } } }, "str.contains('a')"],
      [{ "!": { "in": [ { "var": "color" }, [ "yellow", "green" ] ] } }, "!({'yellow', 'green'}.?[true].contains(color))"],
      [{ "!": { "==": [ carsCount, 2 ] } }, "!(cars.size() == 2)"],
      // `!=` can be a result of export with `reverseOperatorsForNot`
      [{ "!=": [ num, 2 ] }, "!(num == 2)"],
      [{ "!": { "!=": [ num, 2 ] } }, "num == 2"],
      [{ "!=": [ carsCount, 2 ] }, "!(cars.size() == 2)"],
      [{ "some": [ cars, { "!=": [ year, 1 ] } ] }, "cars.?[!(year == 1)].size() > 0"],
      [{ "some": [ cars, { "!": { "==": [ year, 1 ] } } ] }, "cars.?[!(year == 1)].size() > 0"],
      [{ "some": [ cars, { "and": [ { "!": { "==": [ year, 1 ] } }, { "==": [ vendor, "a" ] } ] } ] }, "cars.?[!(year == 1) && vendor == 'a'].size() > 0"],
      [{ "some": [ cars, { "!": { "in": [ "a", vendor ] } } ] }, "cars.?[!(vendor.contains('a'))].size() > 0"],
    ];

    for (const [name, configFns, spels, logics] of [
      [
        "not allowed for field, reverseOperatorsForNot == true",
        [with_restricted_operators, configs.with_reverse_operators],
        [...spelCases, ...spelCasesRestricted], [...jsonLogicCases, ...jsonLogicCasesRestricted]
      ],
      [
        "not allowed for field, reverseOperatorsForNot == false",
        [with_restricted_operators],
        [...spelCases, ...spelCasesRestricted], [...jsonLogicCases, ...jsonLogicCasesRestricted]
      ],
      [
        "not configured, reverseOperatorsForNot == true",
        [without_not_operators, configs.with_reverse_operators],
        spelCases, jsonLogicCases
      ],
    ]) {
      describe(name, () => {
        for (const [spel, expected] of spels) {
          describe(`SpEL ${spel}`, () => {
            export_checks(configFns, spel, "SpEL", { spel: expected ?? spel });
          });
        }
        for (const [logic, spel] of logics) {
          describe(`JsonLogic ${JSON.stringify(logic)}`, () => {
            export_checks(configFns, logic, "JsonLogic", { spel });
            it("should be same after export to JsonLogic and import", () => {
              const config = configFns.reduce((c, f) => f(c), BasicConfig);
              const { tree } = load_tree(logic, config, "JsonLogic");
              const { logic: exported } = Utils.jsonLogicFormat(tree, config);
              const { tree: tree2, errors } = load_tree(exported, config, "JsonLogic");
              expect(errors).to.eql([]);
              expect(Utils.spelFormat(tree2, config)).to.equal(spel);
            });
          });
        }
      });
    }

    // Eg. `between` is not allowed, but `not_between` is
    const with_only_negative_operators = (BasicConfig) => ({
      ...BasicConfig,
      fields: {
        num: { type: "number", operators: ["equal", "not_between"] },
        num2: { type: "number", operators: ["not_equal", "greater_or_equal"] },
        str: { type: "text", operators: ["not_like", "is_not_null"] },
        cars: {
          type: "!group",
          mode: "array",
          operators: ["not_equal", "none"],
          subfields: {
            year: { type: "number", operators: ["not_equal", "not_between"] },
          },
        },
      },
    });
    const spelCasesNegative = [
      ["(num == 9 || !(num >= 1 && num <= 3))", "(num == 9 || (num < 1 || num > 3))"],
      ["!(num >= 1 && num <= 3)", "(num < 1 || num > 3)"],
      ["(num >= 1 && num <= 3)", "!(num < 1 || num > 3)"],
      ["(num < 1 || num > 3)"],
      ["(num == 9 && !(num < 1 || num > 3))"],
      ["num != 9", "!(num == 9)"],
      ["num2 == 9", "!(num2 != 9)"],
      ["!(num2 == 9)", "num2 != 9"],
      ["num2 < 9", "!(num2 >= 9)"],
      ["str.contains('a')", "!(!(str.contains('a')))"],
      ["!(str.contains('a'))"],
      ["str == null", "!(str != null)"],
      ["cars.size() == 2", "!(cars.size() != 2)"],
      ["cars.?[year == 1].size() == 0", "cars.?[!(year != 1)].size() == 0"],
      ["cars.?[!(year >= 1 && year <= 3)].size() == 0", "cars.?[(year < 1 || year > 3)].size() == 0"],
    ];
    for (const [name, configFns] of [
      ["reverseOperatorsForNot == true", [with_only_negative_operators, configs.with_reverse_operators]],
      ["reverseOperatorsForNot == false", [with_only_negative_operators]],
    ]) {
      describe(`only reversed operator is allowed for field, ${name}`, () => {
        for (const [spel, expected] of spelCasesNegative) {
          describe(`SpEL ${spel}`, () => {
            export_checks(configFns, spel, "SpEL", { spel: expected ?? spel });
          });
        }
      });
    }

    describe("unknown field", () => {
      export_checks([with_restricted_operators, configs.with_reverse_operators], "!(unknown == 2)", "SpEL", {}, [
        "No config for field unknown",
        "Can't convert arg of type op-eq",
      ]);
    });
  });

  describe("should handle NOT in ElasticSearch", () => {
    const num2 = { "term": { "num": 2 } };
    const login = { "term": { "login": "ukrbublik" } };
    const anyIn = { "terms": { "color": [ "yellow", "green" ] } };
    const notIn = { "bool": { "must_not": anyIn } };

    const selectGroup = (conjunction, operator, values) => ({
      type: "group",
      properties: { conjunction, not: true },
      children1: [
        {
          type: "rule",
          properties: { field: "color", operator, value: [ values ], valueSrc: [ "value" ], valueType: [ "multiselect" ] },
        },
        {
          type: "rule",
          properties: { field: "num", operator: "equal", value: [ 2 ], valueSrc: [ "value" ], valueType: [ "number" ] },
        },
      ],
    });

    describe("NOT AND with 2 rules", () => {
      export_checks(configs.with_number_and_string, "!(num == 2 && login == 'ukrbublik')", "SpEL", {
        spel: "!(num == 2 && login == 'ukrbublik')",
        elasticSearch: {
          "bool": {
            "should": [
              { "bool": { "must_not": [ num2 ] } },
              { "bool": { "must_not": [ login ] } },
            ]
          }
        },
      });
    });

    describe("NOT with 1 rule", () => {
      export_checks(configs.with_number_and_string, "!(num == 2)", "SpEL", {
        elasticSearch: {
          "bool": {
            "must_not": [ num2 ]
          }
        },
      });
    });

    describe("NOT AND inside NOT OR", () => {
      export_checks(configs.with_number_and_string, "!(login == 'ukrbublik' || !(num == 2 && login == 'ukrbublik'))", "SpEL", {
        elasticSearch: {
          "bool": {
            "must_not": [
              login,
              {
                "bool": {
                  "should": [
                    { "bool": { "must_not": [ num2 ] } },
                    { "bool": { "must_not": [ login ] } },
                  ]
                }
              }
            ]
          }
        },
      });
    });

    describe("NOT AND with a rule that has multiple values", () => {
      export_checks(configs.with_all_types, "!({'yellow', 'green'}.contains(color) && num == 2)", "SpEL", {
        elasticSearch: {
          "bool": {
            "should": [
              { "bool": { "must_not": [ anyIn ] } },
              { "bool": { "must_not": [ num2 ] } },
            ]
          }
        },
      });
    });

    describe("NOT AND with an empty selection", () => {
      export_checks(configs.with_all_types, selectGroup("AND", "select_any_in", []), "default", {
        elasticSearch: { "bool": { "must_not": [ num2 ] } },
      });
    });

    describe("NOT AND with a multi-value Not in rule", () => {
      export_checks(configs.with_all_types, selectGroup("AND", "select_not_any_in", ["yellow", "green"]), "default", {
        elasticSearch: {
          "bool": {
            "should": [
              { "bool": { "must_not": [ notIn ] } },
              { "bool": { "must_not": [ num2 ] } },
            ]
          }
        },
      });
    });

    describe("NOT OR with a multi-value Not in rule", () => {
      export_checks(configs.with_all_types, selectGroup("OR", "select_not_any_in", ["yellow", "green"]), "default", {
        elasticSearch: { "bool": { "must_not": [ notIn, num2 ] } },
      });
    });
  });

  describe("should handle NOT with 1 rule inside NOT with 2 rules", () => {
    describe("reverseOperatorsForNot == true", () => {
      export_checks([configs.with_number_and_string, configs.with_reverse_operators], inits.spel_with_not_not, "SpEL", {
        // will convert `!(num == 3)` to `num != 3`
        spel: "!(num == 2 || num != 3)"
      });
    });

    describe("reverseOperatorsForNot == false", () => {
      export_checks([configs.with_number_and_string], inits.spel_with_not_not, "SpEL", {
        spel: "!(num == 2 || !(num == 3))"
      });
    });
  });

});
