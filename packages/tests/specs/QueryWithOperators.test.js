import * as configs from "../support/configs";
import * as inits from "../support/inits";
import { export_checks } from "../support/utils";
import { Utils, BasicFuncs } from "@react-awesome-query-builder/core";
import { BasicConfig } from "@react-awesome-query-builder/ui";
import { SqlUtils } from "@react-awesome-query-builder/sql";
import { expect } from "chai";


describe("query with ops", () => {
  describe("reverseOperatorsForNot == true", () => {
    export_checks([configs.with_all_types, configs.with_reverse_operators], inits.with_ops, "JsonLogic", {
      "spel": "(text == 'Long\nText' && num != 2 && str.contains('abc') && !(str.contains('xyz')) && (num >= 1 && num <= 2) && (num < 3 || num > 4) && num == null && {'yellow'}.?[true].contains(color) && !({'green'}.?[true].contains(color)) && !(multicolor.equals({'yellow'})))",
      "query": "(text == \"Long\\nText\" && num != 2 && str Contains \"abc\" && str Not Contains \"xyz\" && num >= 1 && num <= 2 && (num < 3 || num > 4) && !num && color IN (\"yellow\") && color NOT IN (\"green\") && multicolor != [\"yellow\"])",
      "queryHuman": "(Textarea = Long\nText AND Number != 2 AND String Contains abc AND String Not Contains xyz AND Number BETWEEN 1 AND 2 AND Number NOT BETWEEN 3 AND 4 AND Number IS NULL AND Color IN (Yellow) AND Color NOT IN (Green) AND Colors != [Yellow])",
      "sql": "(text = 'Long\\nText' AND num <> 2 AND str LIKE '%abc%' AND str NOT LIKE '%xyz%' AND num BETWEEN 1 AND 2 AND num NOT BETWEEN 3 AND 4 AND num IS NULL AND color IN ('yellow') AND color NOT IN ('green') AND multicolor != 'yellow')",
      "mongo": {
        "text": "Long\nText",
        "num": {
          "$ne": 2,
          "$gte": 1,
          "$lte": 2,
          "$not": {
            "$gte": 3,
            "$lte": 4
          },
          "$eq": null
        },
        "str": {
          "$regex": "abc",
          "$not": {
            "$regex": "xyz"
          }
        },
        "color": {
          "$in": [ "yellow" ],
          "$nin": [ "green" ]
        },
        "multicolor": {
          "$ne": [ "yellow" ]
        }
      },
      "logic": {
        "and": [
          {
            "==": [ { "var": "text" },  "Long\nText" ]
          }, {
            "!=": [ { "var": "num" },  2 ]
          }, {
            "in": [ "abc",  { "var": "str" } ]
          }, {
            "!": {
              "in": [
                "xyz",
                { "var": "str" }
              ]
            }
          }, {
            "<=": [  1,  { "var": "num" },  2  ]
          }, {
            "!": {  "<=": [ 3,  { "var": "num" },  4 ]  }
          }, {
            "==": [ { "var": "num" }, null ]
          }, {
            "in": [
              { "var": "color" },  [ "yellow" ]
            ]
          }, {
            "!": {
              "in": [
                { "var": "color" },  [ "green" ]
              ]
            }
          }, {
            "!": {
              "all": [
                { "var": "multicolor" },
                { "in": [ { "var": "" },  [ "yellow" ] ] }
              ]
            }
          }
        ]
      },
      "elasticSearch": {
        "bool": {
          "must": [
            {
              "term": {
                "text": "Long\nText"
              }
            },
            {
              "bool": {
                "must_not": {
                  "term": {
                    "num": 2
                  }
                }
              }
            },
            {
              "regexp": {
                "str": {
                  "value": "abc"
                }
              }
            },
            {
              "bool": {
                "must_not": {
                  "regexp": {
                    "str": {
                      "value": "xyz"
                    }
                  }
                }
              }
            },
            {
              "range": {
                "num": {
                  "gte": "1",
                  "lte": "2"
                }
              }
            },
            {
              "bool": {
                "must_not": {
                  "range": {
                    "num": {
                      "gte": "3",
                      "lte": "4"
                    }
                  }
                }
              }
            },
            {
              "bool": {
                "must_not": {
                  "exists": {
                    "field": "num"
                  }
                }
              }
            },
            {
              "terms": {
                "color": [
                  "yellow"
                ]
              }
            },
            {
              "bool": {
                "must_not": {
                  "terms": {
                    "color": [
                      "green"
                    ]
                  }
                }
              }
            },
            {
              "bool": {
                "must_not": {
                  "term": {
                    "multicolor": "yellow"
                  }
                }
              }
            }
          ]
        }
      }
    });
  });

  describe("reverseOperatorsForNot == false", () => {
    export_checks([configs.with_all_types, configs.without_short_mongo_query], inits.with_ops_and_negation_groups, "JsonLogic", {
      "spel": "(text == 'Long\nText' && num != 2 && str.contains('abc') && !(str.contains('xyz')) && (num >= 1 && num <= 2) && !(num >= 3 && num <= 4) && num == null && {'yellow'}.?[true].contains(color) && !({'green'}.?[true].contains(color)) && !(multicolor.equals({'yellow'})))",
      "query": "(text == \"Long\\nText\" && num != 2 && str Contains \"abc\" && NOT (str Contains \"xyz\") && num >= 1 && num <= 2 && NOT (num >= 3 && num <= 4) && !num && color IN (\"yellow\") && NOT (color IN (\"green\")) && NOT (multicolor == [\"yellow\"]))",
      "queryHuman": "(Textarea = Long\nText AND Number != 2 AND String Contains abc AND NOT (String Contains xyz) AND Number BETWEEN 1 AND 2 AND NOT (Number BETWEEN 3 AND 4) AND Number IS NULL AND Color IN (Yellow) AND NOT (Color IN (Green)) AND NOT (Colors = [Yellow]))",
      "sql": "(text = 'Long\\nText' AND num <> 2 AND str LIKE '%abc%' AND NOT (str LIKE '%xyz%') AND num BETWEEN 1 AND 2 AND NOT (num BETWEEN 3 AND 4) AND num IS NULL AND color IN ('yellow') AND NOT (color IN ('green')) AND NOT (multicolor = 'yellow'))",
      "mongo": {
        "$and": [
          {
            "text": "Long\nText"
          },
          {
            "num": {
              "$ne": 2
            }
          },
          {
            "str": {
              "$regex": "abc"
            }
          },
          {
            "str": {
              "$not": {
                "$regex": "xyz"
              }
            }
          },
          {
            "num": {
              "$gte": 1,
              "$lte": 2
            }
          },
          {
            "num": {
              "$not": {
                "$gte": 3,
                "$lte": 4
              }
            }
          },
          {
            "num": null
          },
          {
            "color": {
              "$in": [
                "yellow"
              ]
            }
          },
          {
            "color": {
              "$not": {
                "$in": [
                  "green"
                ]
              }
            }
          },
          {
            "multicolor": {
              "$not": {
                "$eq": [
                  "yellow"
                ]
              }
            }
          },
        ]
      },
      "logic": {
        "and": [
          {
            "==": [ { "var": "text" },  "Long\nText" ]
          }, {
            "!=": [ { "var": "num" },  2 ]
          }, {
            "in": [ "abc",  { "var": "str" } ]
          }, {
            "!": {
              "and": [
                {
                  "in": [ "xyz", { "var": "str" } ]
                }
              ]
            }
          }, {
            "<=": [  1,  { "var": "num" },  2  ]
          }, {
            "!": {
              "and": [
                {
                  "<=": [  3,  { "var": "num" },  4  ]
                }
              ]
            }
          }, {
            "==": [ { "var": "num" }, null ]
          }, {
            "in": [
              { "var": "color" },
              [ "yellow" ]
            ]
          }, {
            "!": {
              "and": [
                {
                  "in": [
                    { "var": "color" },  [ "green" ]
                  ]
                }
              ]
            }
          }, {
            "!": {
              "and": [
                {
                  "all": [
                    { "var": "multicolor" },
                    { "in": [ { "var": "" },  [ "yellow" ] ] }
                  ]
                }
              ]
            }
          }
        ]
      },
      "elasticSearch": {
        "bool": {
          "must": [
            {
              "term": {
                "text": "Long\nText"
              }
            },
            {
              "bool": {
                "must_not": {
                  "term": {
                    "num": 2
                  }
                }
              }
            },
            {
              "regexp": {
                "str": {
                  "value": "abc"
                }
              }
            },
            {
              "bool": {
                "must_not": [
                  {
                    "regexp": {
                      "str": {
                        "value": "xyz"
                      }
                    }
                  }
                ]
              }
            },
            {
              "range": {
                "num": {
                  "gte": "1",
                  "lte": "2"
                }
              }
            },
            {
              "bool": {
                "must_not": [
                  {
                    "range": {
                      "num": {
                        "gte": "3",
                        "lte": "4"
                      }
                    }
                  }
                ]
              }
            },
            {
              "bool": {
                "must_not": {
                  "exists": {
                    "field": "num"
                  }
                }
              }
            },
            {
              "terms": {
                "color": [
                  "yellow"
                ]
              }
            },
            {
              "bool": {
                "must_not": [
                  {
                    "terms": {
                      "color": [
                        "green"
                      ]
                    }
                  }
                ]
              }
            },
            {
              "bool": {
                "must_not": [
                  {
                    "term": {
                      "multicolor": "yellow"
                    }
                  }
                ]
              }
            }
          ]
        }
      }    
    });
  });

  describe("canShortMongoQuery == false", () => {
    export_checks([configs.with_all_types, configs.without_short_mongo_query], inits.with_ops_and_negation_groups, "JsonLogic", {
      "mongo": {
        "$and": [
          {
            "text": "Long\nText"
          },
          {
            "num": {
              "$ne": 2
            }
          },
          {
            "str": {
              "$regex": "abc"
            }
          },
          {
            "str": {
              "$not": {
                "$regex": "xyz"
              }
            }
          },
          {
            "num": {
              "$gte": 1,
              "$lte": 2
            }
          },
          {
            "num": {
              "$not": {
                "$gte": 3,
                "$lte": 4
              }
            }
          },
          {
            "num": null
          },
          {
            "color": {
              "$in": [
                "yellow"
              ]
            }
          },
          {
            "color": {
              "$not": {
                "$in": [
                  "green"
                ]
              }
            }
          },
          {
            "multicolor": {
              "$not": {
                "$eq": [
                  "yellow"
                ]
              }
            }
          }
        ]
      },
    });
  });

  describe("round trip", () => {
    it("should work", () => {
      const config = configs.with_all_types(BasicConfig);
      const input = { "and": [{ "==": [{ "var": "color" }, null] }] };
      const [tree, errs] = Utils._loadFromJsonLogic(input, config, true);
      expect(errs).to.deep.equal([]);
      const output = Utils.jsonLogicFormat(tree, config);
      expect(output.logic).to.deep.equal(input);
    });
  });

  describe("operators", () => {
    export_checks([configs.with_all_types], inits.with_ops_sql, "SQL", {
      "sql": inits.with_ops_sql,
    });
  });

  describe("NOT in SQL", () => {
    // [sql, expected sql, expected sql if `reverseOperatorsForNot` is true]
    const cases = [
      ["str NOT LIKE 'abc%'", "NOT (str LIKE 'abc%')"],
      ["str NOT LIKE '%abc'", "NOT (str LIKE '%abc')"],
      ["str NOT LIKE '%abc%'", "str NOT LIKE '%abc%'"],
      ["NOT (str LIKE 'abc%')", "NOT (str LIKE 'abc%')"],
      ["NOT (str NOT LIKE 'abc%')", "str LIKE 'abc%'"],
      ["num = 1 AND str NOT LIKE 'abc%'", "(num = 1 AND NOT (str LIKE 'abc%'))"],
      ["num = 1 AND NOT (str LIKE 'abc%')", "(num = 1 AND NOT (str LIKE 'abc%'))"],
      ["num = 1 AND NOT (str NOT LIKE 'abc%')", "(num = 1 AND str LIKE 'abc%')"],
      ["NOT (num = 2)", "NOT (num = 2)", "num <> 2"],
      ["num = 1 AND NOT (num = 2)", "(num = 1 AND NOT (num = 2))", "(num = 1 AND num <> 2)"],
      ["num = 1 AND NOT (str LIKE '%abc%')", "(num = 1 AND NOT (str LIKE '%abc%'))", "(num = 1 AND str NOT LIKE '%abc%')"],
      ["num = 1 AND NOT (num = 2 OR str = 'a')", "(num = 1 AND NOT (num = 2 OR str = 'a'))"],
      ["NOT (LOWER(str) = 'a')", "NOT (LOWER(str) = 'a')", "LOWER(str) <> 'a'"],
    ];
    const with_array_group = (BasicConfig) => ({
      ...BasicConfig,
      fields: {
        num: { type: "number" },
        cars: {
          type: "!group",
          mode: "array",
          subfields: {
            year: { type: "number" },
            vendor: { type: "text" },
          },
        },
      },
    });
    for (const [sql, expected, expectedReversed] of cases) {
      describe(sql, () => {
        export_checks([configs.with_all_types, configs.with_funcs], sql, "SQL", { sql: expected });
      });
      describe(`${sql} with reverseOperatorsForNot`, () => {
        export_checks([configs.with_all_types, configs.with_funcs, configs.with_reverse_operators], sql, "SQL", { sql: expectedReversed ?? expected });
      });
    }

    describe("with reverseOperatorsForNot if reversed operator can't be used", () => {
      const with_equal_only = (BasicConfig) => ({
        ...BasicConfig,
        fields: {
          ...BasicConfig.fields,
          num: { ...BasicConfig.fields.num, operators: ["equal"] },
        },
      });
      const without_not_equal = (BasicConfig) => {
        const { not_equal: _, ...operators } = BasicConfig.operators;
        return { ...BasicConfig, operators };
      };
      for (const [name, configFn] of Object.entries({ with_equal_only, without_not_equal })) {
        const configFns = [configs.with_all_types, configs.with_reverse_operators, configFn];
        for (const [sql, expected] of [
          ["NOT (num = 2)", "NOT (num = 2)"],
          ["str LIKE '%a%' AND NOT (num = 2)", "(str LIKE '%a%' AND NOT (num = 2))"],
        ]) {
          describe(`${name}: ${sql}`, () => {
            export_checks(configFns, sql, "SQL", { sql: expected });
          });
        }
      }
    });

    describe("group of fields", () => {
      const sql = "NOT (results.slider = 22 AND results.stock = true)";
      export_checks([configs.with_struct_and_group], sql, "SQL", { sql });
    });

    describe("one of conditions on fields of one group", () => {
      const cars = { "var": "cars" };
      const year = { "var": "year" };
      const vendor = { "var": "vendor" };
      for (const [sql, having, spel] of [
        [
          "NOT (cars.year = 1) AND cars.vendor = 'x'",
          { "and": [ { "!": { "==": [ year, 1 ] } }, { "==": [ vendor, "x" ] } ] },
          "cars.?[!(year == 1) && vendor == 'x'].size() > 0",
        ],
        [
          "cars.vendor NOT LIKE 'a%' OR cars.year = 1",
          undefined, // `starts_with` is not supported in JsonLogic
          "cars.?[!(vendor.startsWith('a')) || year == 1].size() > 0",
        ],
        [
          "NOT (NOT (cars.year = 1) AND NOT (cars.vendor = 'x'))",
          { "!": { "and": [ { "!": { "==": [ year, 1 ] } }, { "!": { "==": [ vendor, "x" ] } } ] } },
          "cars.?[!(!(year == 1) && !(vendor == 'x'))].size() > 0",
        ],
      ]) {
        describe(sql, () => {
          export_checks([with_array_group], sql, "SQL", {
            ...(having ? { logic: { "and": [ { "some": [ cars, having ] } ] } } : {}),
            spel,
          });
        });
      }

      describe("struct mode", () => {
        const sql = "(NOT (results.slider = 22) AND results.stock = true)";
        export_checks([configs.with_struct_and_group], sql, "SQL", { sql });
      });

      describe("different groups are not joined", () => {
        export_checks([with_array_group], "NOT (cars.year = 1) AND num = 2", "SQL", {
          sql: "(NOT (cars.year = 1) AND num = 2)",
        });
      });
    });
  });

  describe("operands that can't be imported from SQL", () => {
    const funcErrors = ["Unexpected func: FOO()", "Unexpected arg: FOO()"];
    for (const [sql, errors] of [
      ["num = FOO(1)", funcErrors],
      ["num BETWEEN FOO(1) AND 5", funcErrors],
      ["num = CAST('1' AS INT)", ["Unexpected logic type cast"]],
      ["num BETWEEN CAST('1' AS INT) AND 5", ["Unexpected logic type cast"]],
      ["num BETWEEN 1 AND CAST('5' AS INT)", ["Unexpected logic type cast"]],
      ["color IN ('yellow', CAST('green' AS CHAR))", ["Unexpected logic type cast"]],
      ["color NOT IN ('yellow', CAST('green' AS CHAR))", ["Unexpected logic type cast"]],
      ["NOT (CAST('1' AS CHAR))", ["Unexpected logic type cast"]],
      ["LOWER(CAST(str AS CHAR)) = 'a'", ["Unexpected logic type cast"]],
      ["num = -num", ["Unexpected unary operator -"]],
      ["num BETWEEN 1 AND FOO(5)", funcErrors],
      ["color IN ('yellow', FOO(1))", ["Only list of values of one type is supported, but got (yellow, FOO())"]],
    ]) {
      describe(sql, () => {
        export_checks([configs.with_all_types], sql, "SQL", { sql: undefined }, errors);
        export_checks([configs.with_all_types], `num = 1 AND ${sql}`, "SQL", { sql: "num = 1" }, errors);
      });
    }
  });

  describe("LIKE escape", () => {
    export_checks([configs.with_all_types], "str LIKE '%h\\%\\_h%'", "SQL", {
      "sql": "str LIKE '%h\\%\\_h%'",
      "spel": "str.contains('h%_h')"
    });
  });

  describe("list operators with multiple values in ElasticSearch", () => {
    const listRule = (field, operator, values) => ({
      type: "rule",
      properties: { field, operator, value: [ values ], valueSrc: [ "value" ], valueType: [ "multiselect" ] },
    });
    const numRule = {
      type: "rule",
      properties: { field: "num", operator: "equal", value: [ 2 ], valueSrc: [ "value" ], valueType: [ "number" ] },
    };
    const group = (conjunction, children1) => ({ type: "group", properties: { conjunction }, children1 });
    const colors = { "terms": { "color": [ "yellow", "green" ] } };
    const num2 = { "term": { "num": 2 } };

    describe("select_any_in", () => {
      export_checks([configs.with_all_types], group("AND", [ listRule("color", "select_any_in", ["yellow", "green"]), numRule ]), "default", {
        elasticSearch: { "bool": { "must": [ colors, num2 ] } },
        // tip: syntax of "terms" is same for ES 6 and 7, unlike "term"
        elasticSearch7: { "bool": { "must": [ colors, { "term": { "num": { "value": 2 } } } ] } },
      });
    });

    describe("select_not_any_in", () => {
      export_checks([configs.with_all_types], group("OR", [ listRule("color", "select_not_any_in", ["yellow", "green"]), numRule ]), "default", {
        elasticSearch: { "bool": { "should": [ { "bool": { "must_not": colors } }, num2 ] } },
      });
    });

    describe("multiselect_contains", () => {
      export_checks([configs.with_all_types], group("AND", [ listRule("multicolor", "multiselect_contains", ["yellow", "green"]) ]), "default", {
        elasticSearch: { "bool": { "must": [ { "terms": { "multicolor": [ "yellow", "green" ] } } ] } },
      });
    });

    describe("multiselect_equals", () => {
      export_checks([configs.with_all_types], group("OR", [ listRule("multicolor", "multiselect_equals", ["yellow", "green"]), numRule ]), "default", {
        elasticSearch: {
          "bool": {
            "should": [
              { "bool": { "must": [ { "term": { "multicolor": "yellow" } }, { "term": { "multicolor": "green" } } ] } },
              num2,
            ]
          }
        },
      });
    });

    describe("multiselect_not_equals", () => {
      export_checks([configs.with_all_types], group("AND", [ listRule("multicolor", "multiselect_not_equals", ["yellow", "green"]) ]), "default", {
        elasticSearch: {
          "bool": {
            "must": [
              {
                "bool": {
                  "must_not": {
                    "bool": { "must": [ { "term": { "multicolor": "yellow" } }, { "term": { "multicolor": "green" } } ] }
                  }
                }
              }
            ]
          }
        },
      });
    });

    describe("custom elasticSearchFormatValue formats values one by one", () => {
      const withKeywordFormatter = (config) => ({
        ...config,
        widgets: {
          ...config.widgets,
          multiselect: {
            ...config.widgets.multiselect,
            elasticSearchFormatValue: (queryType, values, op, field) => ({ [field + ".keyword"]: values[0] }),
          },
        },
      });
      const yellow = { "term": { "color.keyword": "yellow" } };
      const green = { "term": { "color.keyword": "green" } };

      describe("1 value", () => {
        export_checks([configs.with_all_types, withKeywordFormatter], group("AND", [ listRule("color", "select_any_in", ["yellow"]) ]), "default", {
          elasticSearch: { "bool": { "must": [ yellow ] } },
        });
      });

      describe("2 values", () => {
        export_checks([configs.with_all_types, withKeywordFormatter], group("AND", [
          listRule("color", "select_any_in", ["yellow", "green"]),
          listRule("color", "select_not_any_in", ["yellow", "green"]),
        ]), "default", {
          elasticSearch: {
            "bool": {
              "must": [
                { "bool": { "should": [ yellow, green ] } },
                { "bool": { "must_not": { "bool": { "should": [ yellow, green ] } } } },
              ]
            }
          },
        });
      });
    });

    describe("overridden elasticSearchQueryType keeps meaning of operator", () => {
      const withMatch = (config) => ({
        ...config,
        operators: {
          ...config.operators,
          select_any_in: { ...config.operators.select_any_in, elasticSearchQueryType: "match" },
          multiselect_contains: { ...config.operators.multiselect_contains, elasticSearchQueryType: "match" },
          multiselect_equals: { ...config.operators.multiselect_equals, elasticSearchQueryType: "match" },
        },
      });
      const matches = (field) => [ { "match": { [field]: "yellow" } }, { "match": { [field]: "green" } } ];

      export_checks([configs.with_all_types, withMatch], group("OR", [
        listRule("color", "select_any_in", ["yellow", "green"]),
        listRule("color", "select_not_any_in", ["yellow", "green"]),
        listRule("multicolor", "multiselect_contains", ["yellow", "green"]),
        listRule("multicolor", "multiselect_equals", ["yellow", "green"]),
      ]), "default", {
        elasticSearch: {
          "bool": {
            "should": [
              { "bool": { "should": matches("color") } },
              { "bool": { "must_not": { "bool": { "should": matches("color") } } } },
              { "bool": { "should": matches("multicolor") } },
              { "bool": { "must": matches("multicolor") } },
            ]
          }
        },
      });
    });

    describe("explicit terms with custom elasticSearchFormatValue", () => {
      const withTermsFormatter = (config) => ({
        ...config,
        operators: {
          ...config.operators,
          select_any_in: { ...config.operators.select_any_in, elasticSearchQueryType: "terms" },
        },
        widgets: {
          ...config.widgets,
          multiselect: {
            ...config.widgets.multiselect,
            elasticSearchFormatValue: (queryType, values, op, field) => ({ [field]: values }),
          },
        },
      });
      const yellow = { "terms": { "color": [ "yellow" ] } };
      const green = { "terms": { "color": [ "green" ] } };

      export_checks([configs.with_all_types, withTermsFormatter], group("AND", [
        listRule("color", "select_any_in", ["yellow"]),
        listRule("color", "select_any_in", ["yellow", "green"]),
        listRule("color", "select_not_any_in", ["yellow", "green"]),
      ]), "default", {
        elasticSearch: {
          "bool": {
            "must": [
              yellow,
              { "bool": { "should": [ yellow, green ] } },
              { "bool": { "must_not": { "bool": { "should": [ yellow, green ] } } } },
            ]
          }
        },
      });
    });

    describe("custom operators", () => {
      const withIdIn = (elasticSearchQueryType) => (config) => {
        const { select, ...types } = config.types;
        const { multiselect } = select.widgets;
        return {
          ...config,
          operators: {
            ...config.operators,
            id_in: { label: "ID in", reversedOp: "id_not_in", elasticSearchQueryType },
            id_not_in: { label: "ID not in", reversedOp: "id_in", isNotOp: true },
          },
          types: {
            ...types,
            select: {
              ...select,
              widgets: {
                ...select.widgets,
                multiselect: { ...multiselect, operators: [ ...multiselect.operators, "id_in", "id_not_in" ] },
              },
            },
          },
        };
      };
      const yellow = { "term": { "color": "yellow" } };
      const green = { "term": { "color": "green" } };
      const rules = [
        listRule("color", "id_in", ["yellow", "green"]),
        listRule("color", "id_not_in", ["yellow", "green"]),
      ];

      describe("term - values are joined by conjunction of group", () => {
        describe("OR", () => {
          export_checks([configs.with_all_types, withIdIn("term")], group("OR", rules), "default", {
            elasticSearch: { "bool": { "should": [ yellow, green, { "bool": { "must_not": [ yellow, green ] } } ] } },
          });
        });

        describe("AND", () => {
          export_checks([configs.with_all_types, withIdIn("term")], group("AND", rules), "default", {
            elasticSearch: { "bool": { "must": [ yellow, green, { "bool": { "must_not": [ yellow, green ] } } ] } },
          });
        });
      });

      describe("terms - any of values", () => {
        export_checks([configs.with_all_types, withIdIn("terms")], group("AND", rules), "default", {
          elasticSearch: { "bool": { "must": [ colors, { "bool": { "must_not": colors } } ] } },
        });
      });
    });

    describe("empty selection is ignored", () => {
      export_checks([configs.with_all_types], group("AND", [ listRule("color", "select_any_in", []), numRule ]), "default", {
        elasticSearch: { "bool": { "must": [ num2 ] } },
      });
    });
  });

  describe("LIKE escape for BigQuery", () => {
    export_checks([configs.with_all_types, configs.with_sql_dialect("BigQuery")], "str LIKE '%h\\\\%\\\\_h%'", "SQL", {
      "sql": "str LIKE '%h\\\\%\\\\_h%'",
      "spel": "str.contains('h%_h')"
    });
  });

  describe("escape of quotes and backslashes in SQL", () => {
    const str = { var: "str" };
    // value is: a\b'c%
    const value = "a\\b'c%";
    const like = { and: [{ in: [value, str] }] };
    // tip: JsonLogic doesn't support starts_with and ends_with, so use SpEL
    const startsWith = String.raw`str.startsWith('a\b''c%')`;
    const endsWith = String.raw`str.endsWith('a\b''c%')`;
    const equal = { and: [{ "==": [str, value] }] };
    const oreillyLike = { and: [{ in: ["O'Reilly", str] }] };
    const oreillyEqual = { and: [{ "==": [str, "O'Reilly"] }] };

    // SQL should be imported to `query` and exported back without changes
    const checkRoundTrip = (configFns, name, sql, query) => {
      const isSpel = typeof query === "string";
      describe(name, () => {
        export_checks(configFns, query, isSpel ? "SpEL" : "JsonLogic", { sql });
        export_checks(configFns, sql, "SQL", { sql, [isSpel ? "spel" : "logic"]: query });
      });
    };

    for (const dialect of [undefined, "MySQL"]) {
      describe(dialect ?? "default dialect", () => {
        const configFns = [configs.with_all_types, configs.with_sql_dialect(dialect)];
        checkRoundTrip(configFns, "like", String.raw`str LIKE '%a\\\\b\'c\%%'`, like);
        checkRoundTrip(configFns, "starts_with", String.raw`str LIKE 'a\\\\b\'c\%%'`, startsWith);
        checkRoundTrip(configFns, "ends_with", String.raw`str LIKE '%a\\\\b\'c\%'`, endsWith);
        checkRoundTrip(configFns, "equal", String.raw`str = 'a\\b\'c%'`, equal);
        checkRoundTrip(configFns, "O'Reilly (like)", String.raw`str LIKE '%O\'Reilly%'`, oreillyLike);
        checkRoundTrip(configFns, "O'Reilly (equal)", String.raw`str = 'O\'Reilly'`, oreillyEqual);

        describe("doubled quote", () => {
          export_checks(configFns, "str LIKE '%O''Reilly%'", "SQL", {
            sql: String.raw`str LIKE '%O\'Reilly%'`,
            logic: oreillyLike,
          });
        });
      });
    }

    describe("unsupported LIKE patterns", () => {
      const error = (pattern) => `Can't import LIKE pattern '${pattern}'. Supported patterns: '%text%', 'text%', '%text'`;
      for (const dialect of ["MySQL", "PostgreSQL"]) {
        const configFns = [configs.with_all_types, configs.with_sql_dialect(dialect)];
        for (const pattern of ["abc", String.raw`abc\%`, "a%c", "a_c", "a%c%", "%a%c", "%a_c%", "_abc%", "%abc_"]) {
          for (const op of ["LIKE", "NOT LIKE"]) {
            describe(`${dialect}: ${op} '${pattern}'`, () => {
              export_checks(configFns, `str ${op} '${pattern}'`, "SQL", {}, [error(pattern)]);
              export_checks(configFns, `num = 1 AND str ${op} '${pattern}'`, "SQL", { sql: "num = 1" }, [error(pattern)]);
            });
          }
        }
      }

      describe("can be supported by custom operator", () => {
        const with_exact_like = (BasicConfig) => ({
          ...BasicConfig,
          operators: {
            ...BasicConfig.operators,
            exact_like: {
              label: "Is like",
              sqlOp: "LIKE",
              valueSources: ["value"],
              sqlFormatOp: (field) => `${field} LIKE 'abc'`,
              sqlImport: (sqlObj) => {
                if (sqlObj?.operator !== "LIKE" || /[%_]/.test(sqlObj.children?.[1]?.value)) {
                  throw new Error("Not supported");
                }
                return { ...sqlObj, operator: "exact_like" };
              },
            },
          },
          types: {
            ...BasicConfig.types,
            text: {
              ...BasicConfig.types.text,
              widgets: {
                ...BasicConfig.types.text.widgets,
                text: {
                  ...BasicConfig.types.text.widgets.text,
                  operators: [...BasicConfig.types.text.widgets.text.operators, "exact_like"],
                },
              },
            },
          },
        });
        export_checks([configs.with_all_types, with_exact_like], "str LIKE 'abc'", "SQL", { sql: "str LIKE 'abc'" });
      });
    });

    describe("escaped trailing %", () => {
      for (const dialect of ["MySQL", "PostgreSQL"]) {
        const configFns = [configs.with_all_types, configs.with_sql_dialect(dialect)];
        const cases = [
          [String.raw`str LIKE '%abc\%'`, String.raw`str LIKE '%abc\%'`],
          [String.raw`str NOT LIKE '%abc\%'`, String.raw`NOT (str LIKE '%abc\%')`],
          [String.raw`num = 1 AND str NOT LIKE '%abc\%'`, String.raw`(num = 1 AND NOT (str LIKE '%abc\%'))`],
        ];
        for (const [sql, expected] of cases) {
          describe(`${dialect}: ${sql}`, () => {
            export_checks(configFns, sql, "SQL", { sql: expected });
          });
        }
      }
    });

    describe("BigQuery", () => {
      const configFns = [configs.with_all_types, configs.with_sql_dialect("BigQuery")];
      checkRoundTrip(configFns, "like", String.raw`str LIKE '%a\\\\b\'c\\%%'`, like);
      checkRoundTrip(configFns, "starts_with", String.raw`str LIKE 'a\\\\b\'c\\%%'`, startsWith);
      checkRoundTrip(configFns, "ends_with", String.raw`str LIKE '%a\\\\b\'c\\%'`, endsWith);
      checkRoundTrip(configFns, "equal", String.raw`str = 'a\\b\'c%'`, equal);
      checkRoundTrip(configFns, "O'Reilly", String.raw`str LIKE '%O\'Reilly%'`, oreillyLike);
      checkRoundTrip(configFns, "control chars", String.raw`str = '\x00\b\t\n\r\x1a'`, { and: [{ "==": [str, "\0\b\t\n\r\x1a"] }] });
      describe("all escape sequences", () => {
        const sql = String.raw`str = '\x41\X4a\101\u0042\U0001F600\a\b\f\v\?\"\\x41'`;
        const value = "AJAB\u{1F600}\x07\b\f\v?\"\\x41";
        export_checks(configFns, sql, "SQL", { logic: { and: [{ "==": [str, value] }] } });
      });
    });

    describe("option `database` if `sqlDialect` is not set", () => {
      const getValue = (sql, database, dialect = undefined) => {
        const config = [configs.with_all_types, configs.with_sql_dialect(dialect)].reduce((c, f) => f(c), BasicConfig);
        const { tree, errors } = SqlUtils.loadFromSql(sql, config, { database });
        expect(errors).to.eql([]);
        return Utils.getTree(tree).children1[0].properties.value[0];
      };
      const getOperator = (sql, database) => {
        const { tree, errors } = SqlUtils.loadFromSql(sql, configs.with_all_types(BasicConfig), { database });
        expect(errors).to.eql([]);
        const { operator, value } = Utils.getTree(tree).children1[0].properties;
        return [operator, value[0]];
      };
      const expectError = (sql, database, error) => {
        const { tree, errors } = SqlUtils.loadFromSql(sql, configs.with_all_types(BasicConfig), { database });
        expect(tree).to.equal(undefined);
        expect(errors.join("; ")).to.contain(error);
      };
      const path = String.raw`C:\new\dir`;
      const equal = String.raw`str = 'C:\new\dir'`;
      const like = String.raw`str LIKE '%C:\new\dir%'`;

      for (const database of ["TransactSQL", "Sqlite", "DB2", "Athena", "Trino", "FlinkSQL"]) {
        it(`${database}: backslash is a regular char`, () => {
          expect(getValue(equal, database)).to.equal(path);
          expect(getValue(like, database)).to.equal(path);
          expect(getValue(String.raw`str = 'C:\'`, database)).to.equal("C:\\");
          expect(getValue("str = 'O''Reilly'", database)).to.equal("O'Reilly");
          expect(getValue(String.raw`str LIKE '%a\%'`, database)).to.equal("a\\");
        });
      }
      it("Postgresql: backslash is an escape char only in LIKE", () => {
        expect(getValue(equal, "Postgresql")).to.equal(path);
        expect(getValue(String.raw`str LIKE '%C:\\new\%%'`, "Postgresql")).to.equal(String.raw`C:\new%`);
      });
      it("Snowflake: backslash is an escape char only in strings", () => {
        expect(getValue(String.raw`str = 'C:\\new'`, "Snowflake")).to.equal(String.raw`C:\new`);
        expect(getValue(String.raw`str LIKE '%C:\\new%'`, "Snowflake")).to.equal(String.raw`C:\new`);
      });
      for (const database of ["MySQL", "MariaDB", "Hive", "Redshift", "BigQuery", undefined]) {
        it(`${database}: backslash is an escape char`, () => {
          expect(getValue(String.raw`str = 'C:\\new\'s'`, database)).to.equal(String.raw`C:\new's`);
          expect(getValue(String.raw`str LIKE '%C:\\\\new%'`, database)).to.equal(String.raw`C:\new`);
        });
      }
      it("options are not changed", () => {
        const options = {};
        SqlUtils.loadFromSql("num = 1", configs.with_all_types(BasicConfig), options);
        expect(options).to.eql({});
      });
      it("BigQuery: own escape sequences", () => {
        expect(getValue(String.raw`str = '\x41'`, "BigQuery")).to.equal("A");
      });
      it("`sqlDialect` has priority", () => {
        expect(getValue(String.raw`str = 'C:\\new'`, "Sqlite", "MySQL")).to.equal(String.raw`C:\new`);
        expect(getValue(equal, "MySQL", "PostgreSQL")).to.equal(path);
      });
      it("ESCAPE in LIKE", () => {
        expect(getValue(String.raw`str LIKE '%a\%b%' ESCAPE '\'`, "Sqlite")).to.equal("a%b");
        expect(getValue(String.raw`str LIKE '%a!%b\c%' ESCAPE '!'`, "Sqlite")).to.equal(String.raw`a%b\c`);
        expect(getValue("str LIKE '%a!_b%' ESCAPE '!'", "MySQL")).to.equal("a_b");
        expect(getValue("str LIKE '%a😊!b%' ESCAPE '😊'", "Sqlite")).to.equal("a!b");
        expect(getValue("str LIKE '%a😊%😊😊😀%' ESCAPE '😊'", "Postgresql")).to.equal("a%😊😀");
        expect(getValue(String.raw`str LIKE '%a\%' ESCAPE ''`, "Postgresql")).to.equal("a\\");
        expectError("str LIKE '%a!' ESCAPE '!'", "Sqlite", "Can't import LIKE pattern");
        expectError("str LIKE '%a!%' ESCAPE '!!'", "Sqlite", "ESCAPE should be a single character, but got '!!'");
      });
      describe("backslashes in names of columns and tables are not changed", () => {
        const names = ["a\\q", "a\\n", "a\\u0041", "a\\\\b", "a\\", "a\\'b", "a'b"];
        const quotesForDatabases = {
          "`": ["MySQL", "MariaDB", "Hive", "Snowflake", "Sqlite", "TransactSQL", "DB2", "Athena", "Trino", "FlinkSQL", "Postgresql", undefined],
          "\"": ["Postgresql", "Redshift", undefined],
          "[": ["TransactSQL"],
        };
        for (const quote in quotesForDatabases) {
          const wrap = (name) => quote + name + (quote === "[" ? "]" : quote);
          for (const database of quotesForDatabases[quote]) {
            it(`${database}: ${wrap("name")}`, () => {
              for (const dialect of [undefined, "MySQL", "PostgreSQL"]) {
                for (const name of names) {
                  if (quote === "\"" && name.endsWith("\\") && dialect !== "PostgreSQL") {
                    // \" is an escaped quote
                    continue;
                  }
                  const config = configs.with_sql_dialect(dialect)({
                    ...BasicConfig,
                    fields: {
                      [name]: { type: "text" },
                      [`tbl${name}`]: { type: "!struct", subfields: { col: { type: "text" } } },
                    },
                  });
                  const sql = `${wrap(name)} = 'abc' AND ${wrap(`tbl${name}`)}.col = 'abc'`;
                  const { tree, errors } = SqlUtils.loadFromSql(sql, config, { database });
                  expect(errors, sql).to.eql([]);
                  const { fixedTree, fixedErrors } = Utils.sanitizeTree(tree, config);
                  expect(fixedErrors, sql).to.eql([]);
                  const fields = Utils.getTree(fixedTree).children1.map(rule => rule.properties.field);
                  expect(fields, sql).to.eql([name, `tbl${name}.col`]);
                }
              }
            });
          }
        }
      });
      describe("escape sequences in quoted names for BigQuery", () => {
        // https://cloud.google.com/bigquery/docs/reference/standard-sql/lexical#quoted_identifiers
        const names = {
          "a\\u0041": "aA",
          "a\\U00000041": "aA",
          "a\\x41\\101": "aAA",
          "a\\\\u0041": "a\\u0041",
          "a\\\\b": "a\\b",
          "a\\\\": "a\\",
          "a\\nb": "a\nb",
          "a\\'b\\\"c": "a'b\"c",
          "a\\\\\\'b": "a\\'b",
          "a\\`b": "a`b",
          "a\\\\\\`b": "a\\`b",
          "\\`a\\`": "`a`",
          "a\\x60b": "a`b",
          "a'b": "a'b",
        };
        const load = (sql, field, options, dialect) => {
          const [name, subfield] = field;
          const config = configs.with_sql_dialect(dialect)({
            ...BasicConfig,
            fields: {
              str: { type: "text" },
              [name]: subfield ? { type: "!struct", subfields: { [subfield]: { type: "text" } } } : { type: "text" },
            },
          });
          const { tree, errors } = SqlUtils.loadFromSql(sql, config, options);
          expect(errors, sql).to.eql([]);
          const { fixedTree, fixedErrors } = Utils.sanitizeTree(tree, config);
          expect(fixedErrors, sql).to.eql([]);
          return Utils.getTree(fixedTree).children1.map(rule => [rule.properties.field, ...rule.properties.value]);
        };
        for (const [options, dialect] of [
          [{ database: "BigQuery" }, undefined], [{ database: "BigQuery" }, "BigQuery"], [undefined, "BigQuery"]
        ]) {
          it(`database: ${options?.database}, sqlDialect: ${dialect}`, () => {
            for (const quoted in names) {
              const name = names[quoted];
              expect(load(`\`${quoted}\` = 'abc'`, [name], options, dialect)).to.eql([[name, "abc"]]);
              expect(load(`\`${quoted}\`.\`${quoted}\` = 'abc'`, [name, name], options, dialect)).to.eql([[`${name}.${name}`, "abc"]]);
              // names don't affect strings
              expect(load(`str = '\`\\x41\\\`' AND \`${quoted}\` = '\`\\\`' -- \`\\\``, [name], options, dialect)).to.eql([["str", "`A`"], [name, "``"]]);
            }
          });
        }
        for (const [options, dialect] of [
          [{ database: "BigQuery" }, undefined], [{ database: "BigQuery" }, "BigQuery"], [undefined, "BigQuery"]
        ]) {
          it(`functions, database: ${options?.database}, sqlDialect: ${dialect}`, () => {
            const config = configs.with_sql_dialect(dialect)(configs.with_all_types(configs.with_funcs(BasicConfig)));
            const importSql = (sql) => {
              const { tree, errors } = SqlUtils.loadFromSql(sql, config, options);
              return [tree && Utils.sqlFormat(tree, config), errors];
            };
            for (const [quoted, sql] of [
              ["`LOWER`(str) = 'x'", "LOWER(str) = 'x'"],
              ["`LOW\\u0045R`(str) = 'x'", "LOWER(str) = 'x'"],
              ["`\\x4c\\117WER`(str) = 'x'", "LOWER(str) = 'x'"],
              ["str = `LOW\\u0045R`('X')", "str = LOWER('X')"],
              ["NOT `LOW\\u0045R`(str) = 'x'", "NOT (LOWER(str) = 'x')"],
              ["`COAL\\u0045SCE`(str, '') = ''", "COALESCE(str, '') = ''"],
            ]) {
              const expected = importSql(sql);
              expect(expected[0], sql).to.not.equal(undefined);
              expect(expected[1], sql).to.eql([]);
              expect(importSql(quoted), quoted).to.eql(expected);
            }
            const casesConfig = configs.with_case_value_field_text(config);
            const [expectedSpel, spel] = ["IF(num = 1, 'a', 'b')", "`I\\x46`(num = 1, 'a', 'b')"].map(sql => {
              const { tree, errors } = SqlUtils.loadFromSql(sql, casesConfig, options);
              expect(errors, sql).to.eql([]);
              return Utils.spelFormat(tree, casesConfig);
            });
            expect(expectedSpel).to.equal("(num == 1 ? 'a' : 'b')");
            expect(spel).to.equal(expectedSpel);
            // user function LOWER from dataset `ds`, unknown function, NOT is not a function
            for (const sql of ["`ds`.`LOWER`(str) = 'x'", "`ds.LOWER`(str) = 'x'", "`LOW\\\\u0045R`(str) = 'x'", "`NOT`(num = 1)"]) {
              const [res, errors] = importSql(sql);
              expect(res, sql).to.equal(undefined);
              expect(errors, sql).to.not.eql([]);
            }
          });
        }
        it("quoted functions are not supported for other databases", () => {
          for (const database of ["MySQL", "Hive", "Sqlite"]) {
            const { tree, errors } = SqlUtils.loadFromSql("`LOWER`(str) = 'x'", configs.with_all_types(configs.with_funcs(BasicConfig)), { database });
            expect(tree).to.equal(undefined);
            expect(errors.join()).to.contain("Unexpected function name");
          }
        });
        it("sqlDialect has priority over database", () => {
          for (const dialect of ["MySQL", "PostgreSQL"]) {
            expect(load("`a\\u0041` = 'abc'", ["a\\u0041"], { database: "BigQuery" }, dialect)).to.eql([["a\\u0041", "abc"]]);
          }
        });
      });
      it("escape sequences are decoded once and by rules of the database", () => {
        const u = "\\u005c"; // code of \
        expect(getValue(`str = '${u}x41'`, "BigQuery")).to.equal(String.raw`\x41`);
        expect(getValue(`str = '${u}${u}'`, "BigQuery")).to.equal(String.raw`\\`);
        expect(getValue(`str LIKE '%${u}${u}x41%'`, "BigQuery")).to.equal(String.raw`\x41`);
        expect(getValue(String.raw`str = '\\u0041\\n\n'`, "BigQuery")).to.equal("\\u0041\\n\n");
        // \u and \f are not escape sequences in MySQL
        expect(getValue(String.raw`str = '\u0041\f\\u0041\n\\n'`, "MySQL")).to.equal("u0041f\\u0041\n\\n");
      });
      it("Snowflake, Hive, Redshift: own escape sequences", () => {
        expect(getValue(String.raw`str = '\u0041\x42\103\f\0\z\%\\u0041'`, "Snowflake")).to.equal("ABC\f\0z%\\u0041");
        expect(getValue("str = 'O''Reilly'", "Snowflake")).to.equal("O'Reilly");
        expect(getValue(String.raw`str = '\u0041\103\Z\f\x41\\u0041'`, "Hive")).to.equal("AC\x1afx41\\u0041");
        expect(getValue(String.raw`str LIKE '%a\%b%'`, "Hive")).to.equal("a%b");
        expect(getValue(String.raw`str = '\x41\102\7\f\z\%\\x41'`, "Redshift")).to.equal("AB\x07\fz%\\x41");
        expect(getValue(String.raw`str LIKE '%a\\_b%'`, "Redshift")).to.equal("a_b");
        // \% is same as % in string, so it's a wildcard
        expectError(String.raw`str LIKE '%a\%b%'`, "Redshift", "Can't import LIKE pattern '%a%b%'");
        expectError(String.raw`str LIKE '%a\%b%'`, "Snowflake", "Can't import LIKE pattern '%a%b%'");
      });
      it("BigQuery: raw and triple-quoted strings", () => {
        const cases = [
          [`r"''abc''"`, "''abc''"],
          [`r'""abc""'`, "\"\"abc\"\""],
          [`r"""abc"""`, "abc"],
          ["r'''abc'''", "abc"],
          [`R"""a"b""c'd"""`, "a\"b\"\"c'd"],
          [`"""a"b""c'd"""`, "a\"b\"\"c'd"],
          ["'''it's'''", "it's"],
          [String.raw`"\"\"abc\"\""`, "\"\"abc\"\""],
          [`"''abc''"`, "''abc''"],
          [String.raw`r'a\'b\\c\n\u0041'`, String.raw`a\'b\\c\n\u0041`],
          [String.raw`r"""a\"""b"""`, String.raw`a\"""b`],
          [String.raw`"""a\n\"\x41\\"""`, "a\n\"A\\"],
          ["'''a\nb\r\nc'''", "a\nb\nc"],
          ["''''''", ""],
        ];
        for (const [literal, value] of cases) {
          expect(getOperator(`str = ${literal}`, "BigQuery"), literal).to.eql(["equal", value]);
          if (/^r|^"""|^'''/i.test(literal)) {
            expect(getValue(`str = ${literal}`, undefined, "BigQuery"), literal).to.equal(value);
            expect(getValue(`str = ${literal}`, "BigQuery", "PostgreSQL"), literal).to.equal(value);
          }
        }
        // quotes in comments and names don't start a string
        expect(getValue("/* it's */ str = r'''a''' -- it's r'''", "BigQuery")).to.equal("a");
        expect(getValue("`str` = 'r\"\"\"a\"\"\"'", "BigQuery")).to.equal("r\"\"\"a\"\"\"");
      });
      it("all kinds of string literals", () => {
        expect(getOperator("str LIKE \"abc%\"", "BigQuery")).to.eql(["starts_with", "abc"]);
        expect(getOperator("str LIKE '''abc%'''", "BigQuery")).to.eql(["starts_with", "abc"]);
        expect(getOperator(String.raw`str LIKE r'a\_b%'`, "BigQuery")).to.eql(["starts_with", "a_b"]);
        expect(getOperator(String.raw`str = r'a\d'`, "BigQuery")).to.eql(["equal", String.raw`a\d`]);
        expect(getOperator("str LIKE N'abc%'", "TransactSQL")).to.eql(["starts_with", "abc"]);
        expect(getOperator("str = N'O''Reilly'", "TransactSQL")).to.eql(["equal", "O'Reilly"]);
        expect(getOperator("str LIKE N'abc%'", "MySQL")).to.eql(["starts_with", "abc"]);
        expectError("str LIKE \"a%b\"", "BigQuery", "Can't import LIKE pattern 'a%b'");
        expectError("str LIKE X'41'", "MySQL", "Can't import LIKE pattern of type hex_string");
        expectError("str LIKE :param", "MySQL", "Can't import LIKE pattern of type param");
        expectError("str LIKE E'abc%'", "Postgresql", "Unsupported literal E'abc%'");
        expectError("str = E'abc'", "Postgresql", "Unsupported literal E'abc'");
      });
      it("brackets in LIKE are special only in SQL Server", () => {
        expect(getOperator("str LIKE '%10[%]%'", "TransactSQL")).to.eql(["like", "10%"]);
        expect(getOperator("str LIKE 'a[_]b[[]c]%'", "TransactSQL")).to.eql(["starts_with", "a_b[c]"]);
        for (const pattern of ["%[0-9]%", "%[ab]%", "%[^a]%", "%[^]%", "%a[b%", "%[]%"]) {
          expectError(`str LIKE '${pattern}'`, "TransactSQL", `Can't import LIKE pattern '${pattern}'`);
        }
        expect(getOperator("str LIKE '%[0-9]%'", "Sqlite")).to.eql(["like", "[0-9]"]);
      });
    });

    describe("PostgreSQL", () => {
      const configFns = [configs.with_all_types, configs.with_sql_dialect("PostgreSQL")];
      checkRoundTrip(configFns, "like", String.raw`str LIKE '%a\\b''c\%%'`, like);
      checkRoundTrip(configFns, "starts_with", String.raw`str LIKE 'a\\b''c\%%'`, startsWith);
      checkRoundTrip(configFns, "ends_with", String.raw`str LIKE '%a\\b''c\%'`, endsWith);
      checkRoundTrip(configFns, "equal", String.raw`str = 'a\b''c%'`, equal);
      checkRoundTrip(configFns, "O'Reilly", "str LIKE '%O''Reilly%'", oreillyLike);
      checkRoundTrip(configFns, "trailing backslash", String.raw`str = 'C:\new\'`, { and: [{ "==": [str, "C:\\new\\"] }] });
      describe("char with code zero", () => {
        const errors = ["Value \"a\\u0000\" can't be represented in PostgreSQL"];
        for (const logic of [{ in: ["a\0", str] }, { "==": [str, "a\0"] }]) {
          export_checks(configFns, { and: [logic] }, "JsonLogic", { sql: [undefined, errors] });
        }
      });
      checkRoundTrip(configFns, "select", "color IN ('yellow')", { and: [{ in: [{ var: "color" }, ["yellow"]] }] });
    });
  });

  describe("import of SQL names with several parts", () => {
    const text = { type: "text" };
    const struct = (subfields) => ({ type: "!struct", subfields });
    const getConfig = (fields, funcs = BasicFuncs) => ({ ...BasicConfig, fields, funcs });
    const nestedConfig = getConfig({
      str: text,
      t: struct({
        s: struct({
          b: text,
          c: struct({ d: text, e: struct({ f: text }) }),
        }),
        b: text,
      }),
      // should not be mixed up with t.s.b
      s: struct({ b: text }),
      b: text,
    });
    const load = (sql, config, database) => {
      const { tree, errors } = SqlUtils.loadFromSql(sql, config, { database });
      expect(errors, sql).to.eql([]);
      const { fixedTree, fixedErrors } = Utils.sanitizeTree(tree, config);
      expect(fixedErrors, sql).to.eql([]);
      return Utils.sqlFormat(fixedTree, config);
    };
    const expectError = (sql, config, database, message) => {
      const { tree, errors } = SqlUtils.loadFromSql(sql, config, { database });
      expect(tree, sql).to.equal(undefined);
      expect(errors.join(), sql).to.contain(message);
    };

    for (const database of ["BigQuery", "Postgresql", "MySQL", "MariaDB", "Snowflake", "NoQL", "TransactSQL", "Athena", "Trino", "Redshift", undefined]) {
      it(`${database}: 3 parts`, () => {
        for (const sql of ["t.s.b = 'x'", "str = t.s.b", "(t.s.b = 'x' OR s.b = 'x' OR t.b = 'x')", "LOWER(t.s.b) = 'x'", "t.s.b IS NULL"]) {
          expect(load(sql, nestedConfig, database)).to.equal(sql);
        }
        for (const sql of ["`t`.`s`.`b` = 'x'", "t.`s`.b = 'x'", "`t`.s.b = 'x'"]) {
          expect(load(sql, nestedConfig, database), sql).to.equal("t.s.b = 'x'");
        }
      });
    }
    for (const database of ["Postgresql", "Snowflake", "NoQL", "TransactSQL", "Athena", "Trino", "Redshift"]) {
      it(`${database}: 3 parts in double quotes`, () => {
        expect(load("\"t\".\"s\".\"b\" = 'x'", nestedConfig, database)).to.equal("t.s.b = 'x'");
      });
    }
    for (const database of ["BigQuery", "Postgresql", "NoQL", "TransactSQL", "Athena", "Trino", "Redshift"]) {
      it(`${database}: 4 parts`, () => {
        for (const sql of ["t.s.c.d = 'x'", "str = t.s.c.d"]) {
          expect(load(sql, nestedConfig, database)).to.equal(sql);
        }
      });
    }
    for (const database of ["BigQuery", "Postgresql", "NoQL", "Athena", "Trino", "Redshift"]) {
      it(`${database}: 5 parts`, () => {
        expect(load("t.s.c.e.f = 'x'", nestedConfig, database)).to.equal("t.s.c.e.f = 'x'");
      });
    }

    it("escape sequences are decoded in every part for BigQuery", () => {
      expect(load("`\\x74`.`\\u0073`.`\\142` = 'x'", nestedConfig, "BigQuery")).to.equal("t.s.b = 'x'");
    });

    it("name without a table is not mixed up with a nested field", () => {
      for (const database of ["BigQuery", "MySQL", "Postgresql"]) {
        expect(load("b = 'x'", nestedConfig, database)).to.equal("b = 'x'");
      }
    });

    it("unknown part is not skipped", () => {
      for (const database of ["BigQuery", "MySQL", "Postgresql"]) {
        const { tree } = SqlUtils.loadFromSql("t.b.x = 'x'", nestedConfig, { database });
        expect(Utils.getTree(tree).children1[0].properties.field).to.equal("t.b.x");
        // s.b exists, but t is not a schema
        const config = getConfig({ t: struct({ a: text }), s: struct({ b: text }) });
        const { tree: tree2 } = SqlUtils.loadFromSql("t.s.b = 'x'", config, { database });
        expect(Utils.getTree(tree2).children1[0].properties.field).to.equal("t.s.b");
      }
    });

    it("name of schema or database can be omitted in config", () => {
      const config = getConfig({ tbl: struct({ col: text }), alias: { ...text, tableName: "tbl2" } });
      for (const database of ["MySQL", "Postgresql", "TransactSQL", "Snowflake", "Trino"]) {
        expect(load("db.tbl.col = 'x'", config, database)).to.equal("tbl.col = 'x'");
        const { tree } = SqlUtils.loadFromSql("db.tbl2.alias = 'x'", config, { database });
        expect(Utils.getTree(tree).children1[0].properties.field).to.equal("alias");
      }
      expect(load("db.dbo.tbl.col = 'x'", config, "TransactSQL")).to.equal("tbl.col = 'x'");
    });

    describe("schema is omitted only until the longest matching path or a known field", () => {
      const tableB = struct({ b: { ...text, tableName: "s" } }); // tableName is legacy
      for (const [title, fields, expected] of [
        // [name of field in SQL, expected field]
        ["longer path has priority over tableName", { t: struct({ s: struct({ b: text }) }), other: tableB }, {
          "db.t.s.b": "t.s.b",
          "t.s.b": "t.s.b",
          "db.s.b": "other.b",
          "s.b": "other.b",
        }],
        ["longer path has priority over shorter one", { t: struct({ s: struct({ b: text }) }), s: struct({ b: text }) }, {
          "db.t.s.b": "t.s.b",
          "db.s.b": "s.b",
          "db.dbo.s.b": "s.b",
        }],
        ["unknown subfield of a known field is not mixed up with a shorter path", { t: struct({ a: text }), s: struct({ b: text }) }, {
          "db.t.s.b": "db.t.s.b",
          "t.s.b": "t.s.b",
          "db.s.b": "s.b",
        }],
        ["unknown subfield of a known field is not mixed up with tableName", { t: struct({ a: text }), other: tableB }, {
          "db.t.s.b": "db.t.s.b",
          "t.s.b": "t.s.b",
          "db.s.b": "other.b",
          "db.dbo.s.b": "other.b",
        }],
        ["shorter path has priority over tableName", { s: struct({ b: text }), other: tableB }, {
          "db.dbo.s.b": "s.b",
          "db.s.b": "s.b",
          "s.b": "s.b",
        }],
      ]) {
        it(title, () => {
          for (const sqlName in expected) {
            const has4Parts = sqlName.split(".").length === 4;
            for (const database of ["BigQuery", "Postgresql", "TransactSQL", "NoQL", "Athena", "Trino", "Redshift", ...(has4Parts ? [] : ["MySQL", "Snowflake"])]) {
              const { tree, errors } = SqlUtils.loadFromSql(`${sqlName} = 'x'`, getConfig(fields), { database });
              expect(errors, sqlName).to.eql([]);
              expect(Utils.getTree(tree).children1[0].properties.field, `${database}: ${sqlName}`).to.equal(expected[sqlName]);
            }
          }
        });
      }
    });

    it("index of array is not ignored", () => {
      for (const [sql, databases] of [
        ["str[0] = 'x'", ["BigQuery", "Postgresql", "Snowflake", "Trino"]],
        ["t.b[0] = 'x'", ["BigQuery", "Postgresql", "Snowflake", "Trino"]],
        ["t.s.b[0] = 'x'", ["BigQuery", "Postgresql", "Snowflake", "Trino"]],
        ["t.s[0].b = 'x'", ["BigQuery", "Hive", "Snowflake", "Athena"]],
        ["t.b[OFFSET(0)] = 'x'", ["BigQuery"]],
      ]) {
        for (const database of databases) {
          expectError(sql, nestedConfig, database, "Index of array is not supported");
        }
      }
    });

    it("schema of function is not ignored", () => {
      const funcs = {
        ...BasicFuncs,
        dsLower: { ...BasicFuncs.LOWER, sqlFunc: "ds.LOWER" },
      };
      for (const database of ["BigQuery", "Postgresql", "MySQL", "Snowflake", "TransactSQL", "Trino"]) {
        for (const sql of ["ds.LOWER(str) = 'x'", "ds.IF(str = 'a', 'x', 'y')", "ds.NOT(str = 'a')"]) {
          expectError(sql, nestedConfig, database, sql.split("(")[0]);
        }
        expect(load("ds.LOWER(str) = 'x'", getConfig(nestedConfig.fields, funcs), database)).to.equal("ds.LOWER(str) = 'x'");
      }
    });
  });

  describe("import of names in double quotes from SQL", () => {
    const text = { type: "text" };
    const config = {
      ...BasicConfig,
      fields: {
        str: text,
        b: text,
        "c\"d": text,
        "e\\n": text,
        num: { type: "number" },
        num2: { type: "number" },
        t: { type: "!struct", subfields: { b: text, onlyInTable: text } },
      },
      funcs: BasicFuncs,
    };
    const withDialect = (sqlDialect) => configs.with_sql_dialect(sqlDialect)(config);
    const load = (sql, database, conf = config) => {
      const { tree, errors } = SqlUtils.loadFromSql(sql, conf, { database });
      expect(errors, sql).to.eql([]);
      return Utils.getTree(tree).children1.map(({ properties: { field, fieldSrc, operator, value, valueSrc } }) => (
        [fieldSrc === "func" ? field.args.str.value : field, operator, ...value.map((v, i) => (
          valueSrc[i] === "field" ? { field: v } : valueSrc[i] === "func" ? { func: v.func, args: v.args } : v ?? null
        ))]
      ));
    };

    for (const database of ["Sqlite", "TransactSQL", "Snowflake", "DB2", "Athena", "Trino", "Postgresql", "Redshift"]) {
      it(`${database}: name of a column`, () => {
        for (const [sql, expected] of [
          ["str = \"b\"", ["str", "equal", { field: "b" }]],
          ["\"b\" = 'x'", ["b", "equal", "x"]],
          ["\"b\" = \"str\"", ["b", "equal", { field: "str" }]],
          ["LOWER(\"b\") = 'x'", ["b", "equal", "x"]],
          ["\"b\" LIKE '%x%'", ["b", "like", "x"]],
          ["\"b\" IS NULL", ["b", "is_null", null]],
          ["COALESCE(\"b\", '') = ''", ["b", "is_empty"]],
          ["num BETWEEN \"num2\" AND 5", ["num", "between", { field: "num2" }, 5]],
          ["\"onlyInTable\" = 'x'", ["t.onlyInTable", "equal", "x"]],
          ["str = \"\"", ["str", "equal", ""]],
          ["str = 'b'", ["str", "equal", "b"]],
        ]) {
          expect(load(sql, database), sql).to.eql([expected]);
        }
      });
    }

    for (const database of ["Sqlite", "TransactSQL", "Snowflake", "DB2", "Athena", "Trino"]) {
      it(`${database}: special chars in a name`, () => {
        if (database !== "Trino") { // not supported by parser
          expect(load("\"c\"\"d\" = 'x'", database)).to.eql([["c\"d", "equal", "x"]]);
        }
        expect(load("\"e\\n\" = 'x'", database)).to.eql([["e\\n", "equal", "x"]]);
      });
    }

    it("Sqlite: string is used if there is no such column", () => {
      // https://www.sqlite.org/quirks.html
      expect(load("str = \"zz\"", "Sqlite")).to.eql([["str", "equal", "zz"]]);
      expect(load("str LIKE \"%b%\"", "Sqlite")).to.eql([["str", "like", "b"]]);
      const conf = { ...config, fields: { ...config.fields, color: { type: "select", fieldSettings: { listValues: ["x", "y"] } } } };
      expect(load("color IN (\"x\", 'y')", "Sqlite", conf)).to.eql([["color", "select_any_in", ["x", "y"]]]);
      // names are case-insensitive
      expect(load("str = \"B\"", "Sqlite")).to.eql([["str", "equal", { field: "b" }]]);
    });

    it("Sqlite: only ASCII letters are case-insensitive in names", () => {
      const conf = { ...config, fields: { ...config.fields, "é": text, "aé": text, "ſ": text, "K": text } };
      expect(load("str = \"é\"", "Sqlite", conf)).to.eql([["str", "equal", { field: "é" }]]);
      expect(load("str = \"Aé\"", "Sqlite", conf)).to.eql([["str", "equal", { field: "aé" }]]);
      for (const name of ["É", "AÉ", "S", "s"]) {
        expect(load(`str = "${name}"`, "Sqlite", conf), name).to.eql([["str", "equal", name]]);
      }
      expect(load("str = \"k\"", "Sqlite", conf)).to.eql([["str", "equal", { field: "K" }]]);
      // \u212A is Kelvin sign, its lower case is "k"
      expect(load("str = \"\u212A\"", "Sqlite", conf)).to.eql([["str", "equal", "\u212A"]]);
    });

    // Rest of conditions should be kept, and there should be exactly one error
    const expectError = (cond, error, database, conf = config) => {
      const { tree, errors } = SqlUtils.loadFromSql(`num = 1 AND ${cond}`, conf, { database });
      if (error instanceof RegExp) {
        expect(errors.length, cond).to.equal(1);
        expect(errors[0]).to.match(error);
      } else {
        expect(errors, `${database}: ${cond}`).to.eql([error]);
      }
      expect(Utils.getTree(tree).children1.length, cond).to.equal(1);
    };

    for (const database of ["Sqlite", "TransactSQL", "Snowflake", "DB2", "Athena", "Trino", "Postgresql", "Redshift"]) {
      it(`${database}: field that can't be used as a value is reported`, () => {
        for (const [cond, error] of [
          ["str LIKE \"b\"", "Operator \"like\" doesn't support field b as a value"],
          ["str NOT LIKE \"b\"", "Operator \"not_like\" doesn't support field b as a value"],
          ["str LIKE b", "Operator \"like\" doesn't support field b as a value"],
          ["str LIKE LOWER(\"b\")", "Operator \"like\" doesn't support function as a value"],
          ["str = \"str\"", "Can't compare field str with itself"],
          ["str <> \"str\"", "Can't compare field str with itself"],
          ["num BETWEEN 1 AND \"num\"", "Can't compare field num with itself"],
          ["num BETWEEN \"num\" AND 5", "Can't compare field num with itself"],
        ]) {
          expectError(cond, error, database);
        }
      });
    }

    it("function that can't be used is reported", () => {
      const argError = (error) => `Invalid value of arg String for func Lowercase: ${error}`;
      for (const showErrorMessage of [false, true]) {
        const conf = { ...config, settings: { ...config.settings, showErrorMessage } };
        // unknown name in an argument
        expectError("str = LOWER(\"zz\")", argError("No config for field zz"), "TransactSQL", conf);
        expectError("str <> LOWER(zz)", argError("No config for field zz"), "MySQL", conf);
        expectError("LOWER(\"zz\") = 'x'", argError("No config for field zz"), "TransactSQL", conf);
        expectError("str = LOWER(UPPER(\"zz\"))", /No config for field zz$/, "TransactSQL", conf);
        // function at the left side
        expectError("LOWER(str) < b", "Operator less is not supported for field LOWER()", "TransactSQL", conf);
        // argument of other type
        expectError("str = LOWER(num)", argError("Field num is of type number, but expected text"), "TransactSQL", conf);
        // only some functions are allowed for the field
        const confWithFuncs = { ...conf, fields: { ...config.fields, title: { ...text, funcs: ["UPPER"] } } };
        expectError("title = LOWER(b)", "Unsupported function LOWER for field title", "TransactSQL", confWithFuncs);
        expect(load("title = UPPER(b)", "TransactSQL", confWithFuncs).length).to.equal(1);
      }
      for (const database of ["Sqlite", "TransactSQL", "MySQL"]) {
        expect(load("str = LOWER(b)", database).length).to.equal(1);
        expect(load("LOWER(UPPER(str)) = LOWER(UPPER(b))", database).length).to.equal(1);
      }
    });

    it("select with numeric zero in list values", () => {
      for (const listValues of [
        [0, 1, 2],
        ["", 0, 1, 2],
        { 0: "0", 1: "1", 2: "2" },
        [{ value: 0, title: "0" }, { value: 1, title: "1" }, { value: 2, title: "2" }],
      ]) {
        const status = { type: "select", fieldSettings: { listValues } };
        const conf = {
          ...config,
          fields: { ...config.fields, status, statuses: { type: "multiselect", fieldSettings: { listValues } } },
          funcs: {
            ...BasicFuncs,
            STATUS_NAME: {
              label: "Status name", sqlFunc: "STATUS_NAME", returnType: "text",
              args: { status: { ...status, valueSources: ["value"] } },
            },
          },
        };
        for (const sql of [
          "str = STATUS_NAME(0)", "str = STATUS_NAME(1)", "STATUS_NAME(0) = str",
          "status IN (0, 1)", "status IN (1, 2)", "status NOT IN (0)",
        ]) {
          const descr = `${sql}, ${JSON.stringify(listValues)}`;
          const { tree, errors } = SqlUtils.loadFromSql(sql, conf);
          expect(errors, descr).to.eql([]);
          const { fixedTree, allErrors } = Utils.sanitizeTree(tree, conf);
          expect(allErrors, descr).to.eql([]);
          expect(Utils.sqlFormat(fixedTree, conf), descr).to.equal(sql);
        }
        expectError("str = STATUS_NAME(3)",
          "Invalid value of arg status for func Status name: Value 3 is not in the list of allowed values", "Sqlite", conf);
      }
    });

    it("operand that validation would replace is reported", () => {
      const withFields = (fields, settings) => ({
        ...config,
        fields: { ...config.fields, ...fields },
        settings: { ...config.settings, ...settings },
      });
      // invalid value is replaced with a default value
      const title = { ...text, fieldSettings: { defaultValue: "b" } };
      const conf = withFields({ title });
      for (const op of ["=", "<>"]) {
        expectError(`title ${op} "title"`, "Can't compare field title with itself", "Sqlite", conf);
      }
      expectError("title <> LOWER(num)",
        "Invalid value of arg String for func Lowercase: Field num is of type number, but expected text", "Sqlite", conf);
      expect(load("title <> \"b\"", "Sqlite", conf)).to.eql([["title", "not_equal", { field: "b" }]]);

      // constant is changed to fit the limits
      const score = { type: "number", fieldSettings: { min: 0, max: 10 } };
      expectError("score BETWEEN num AND 11", "Value 11 should be from 0 to 10", "Sqlite", withFields({ score }));
      expect(load("score BETWEEN num AND 10", "Sqlite", withFields({ score })).length).to.equal(1);
      // tip: with this setting the constant is not changed, and user can see the error
      const confWithErrors = withFields({ score, title }, { showErrorMessage: true });
      expect(load("score BETWEEN num AND 11", "Sqlite", confWithErrors)).to.eql([["score", "between", { field: "num" }, 11]]);
      expectError("title <> \"title\"", "Can't compare field title with itself", "Sqlite", confWithErrors);
      expectError("title <> LOWER(5)", /^Invalid value of arg String for func Lowercase: Value should have JS type string/, "Sqlite", confWithErrors);

      // argument of a function
      const funcs = {
        ...BasicFuncs,
        LEFT: {
          label: "Left", sqlFunc: "LEFT", returnType: "text",
          args: {
            str: { type: "text", valueSources: ["value", "field"] },
            len: { type: "number", valueSources: ["value"], defaultValue: 1, fieldSettings: { max: 5 } },
          },
        },
      };
      const confWithFunc = { ...config, funcs };
      expect(load("str = LEFT(b, 5)", "MySQL", confWithFunc).length).to.equal(1);
      expectError("str = LEFT(b, 6)",
        "Invalid value of arg len for func Left: Value 6 should be less than or equal to 5", "MySQL", confWithFunc);
      expectError("str = LEFT(b, 'x')", /^Invalid value of arg len for func Left: Value should have JS type number/, "MySQL", confWithFunc);
      expectError("LEFT(b, 6) = str", /Value 6 should be less than or equal to 5$/, "MySQL", confWithFunc);
      // value of a case
      const confWithCases = {
        ...confWithFunc,
        settings: { ...config.settings, caseValueField: { type: "text", valueSources: ["value", "func"] } },
      };
      const importCaseErrors = (sql) => SqlUtils.loadFromSql(sql, confWithCases, { database: "MySQL" }).errors;
      expect(importCaseErrors("IF(num = 1, LEFT(b, 5), 'y')")).to.eql([]);
      expect(importCaseErrors("IF(num = 1, LEFT(b, 6), 'y')")).to.eql([
        "Invalid value of arg len for func Left: Value 6 should be less than or equal to 5"
      ]);
    });

    it("value of a case that can't be used is reported", () => {
      const withValueSources = (valueSources) => ({
        ...config,
        settings: { ...config.settings, caseValueField: { type: "text", valueSources } },
      });
      const importCases = (sql, valueSources = ["value", "field", "func"]) => {
        const { tree, errors } = SqlUtils.loadFromSql(sql, withValueSources(valueSources), { database: "TransactSQL" });
        return { errors, values: tree && Utils.getTree(tree).children1.map(c => c.properties.value[0] ?? null) };
      };
      const argError = "Invalid value of arg String for func Lowercase: No config for field zz";
      for (const [sql, error] of [
        ["IF(num = 1, LOWER(\"zz\"), 'y')", argError],
        ["IF(num = 1, 'x', LOWER(\"zz\"))", argError],
        ["IF(num = 1, \"zz\", 'y')", "No config for field zz"],
        ["IF(str = LOWER(\"zz\"), 'x', 'y')", argError],
      ]) {
        expect(importCases(sql), sql).to.eql({ errors: [error], values: undefined });
      }
      expect(importCases("IF(num = 1, \"b\", 'y')")).to.eql({ errors: [], values: ["b", "y"] });
      expect(importCases("IF(num = 1, LOWER(\"b\"), 'y')").errors).to.eql([]);
      expect(importCases("IF(num = 1, \"b\", 'y')", ["value"])).to.eql({
        errors: ["Field b can't be used as a value of CASE"], values: undefined
      });
      expect(importCases("IF(num = 1, LOWER(\"b\"), 'y')", ["value", "field"])).to.eql({
        errors: ["Function can't be used as a value of CASE"], values: undefined
      });
      expect(importCases("IF(num = 1, 'x', str)", ["field"])).to.eql({
        errors: ["Constant \"x\" can't be used as a value of CASE"], values: undefined
      });
      // tip: NULL is a case without a value
      expect(importCases("IF(num = 1, NULL, 'y')")).to.eql({ errors: [], values: [null, "y"] });
      expect(importCases("IF(num = 1, \"b\", str)", ["field"])).to.eql({ errors: [], values: ["b", "str"] });
    });

    it("comparison that is forbidden by config is reported", () => {
      const conf = {
        ...config,
        settings: { ...config.settings, canCompareFieldWithField: (_left, _leftConf, right) => right !== "b" },
      };
      expectError("str = \"b\"", "Can't compare field str with b", "Sqlite", conf);
      expect(load("\"b\" = \"str\"", "Sqlite", conf)).to.eql([["b", "equal", { field: "str" }]]);
    });

    it("comparison of a function with its argument is supported", () => {
      expect(load("LOWER(\"str\") = \"str\"", "Sqlite")).to.eql([["str", "equal", { field: "str" }]]);
    });

    it("name in ESCAPE is reported", () => {
      const error = "ESCAPE should be a string, but got field b";
      // tip: ESCAPE is not supported by parser for TransactSQL, DB2 and Athena
      for (const database of ["Sqlite", "Snowflake", "Trino", "Postgresql", "Redshift", undefined]) {
        expectError("str LIKE 'abx%' ESCAPE \"b\"", error, database);
        expectError("str NOT LIKE 'abx%' ESCAPE \"b\"", error, database);
      }
      expectError("str LIKE 'abx%' ESCAPE \"B\"", error, "Sqlite");
      expectError("str LIKE 'a!%x%' ESCAPE \"!\"", "ESCAPE should be a string, but got field !", "Snowflake");
      expectError("str LIKE 'abx%' ESCAPE \"b\"", error, "MySQL", withDialect("PostgreSQL"));
    });

    it("string in double quotes can be used in ESCAPE", () => {
      expect(load("str LIKE 'a!%x%' ESCAPE \"!\"", "Sqlite")).to.eql([["str", "starts_with", "a%x"]]);
      expect(load("str LIKE 'ab%x%' ESCAPE \"b\"", "MySQL")).to.eql([["str", "starts_with", "a%x"]]);
      expect(load("str LIKE 'ab%x%' ESCAPE \"b\"", "Sqlite", withDialect("MySQL"))).to.eql([["str", "starts_with", "a%x"]]);
    });

    it("unknown name is reported for other databases", () => {
      for (const database of ["TransactSQL", "Snowflake", "DB2", "Athena", "Trino", "Postgresql"]) {
        expectError("str = \"zz\"", "No config for field zz", database);
      }
    });

    it("it's a string for MySQL, Hive and BigQuery", () => {
      for (const database of ["MySQL", "MariaDB", "Hive", "BigQuery"]) {
        expect(load("str = \"b\"", database)).to.eql([["str", "equal", "b"]]);
      }
    });

    it("sqlDialect has priority over database", () => {
      expect(load("str = \"b\"", "Sqlite", withDialect("MySQL"))).to.eql([["str", "equal", "b"]]);
      expect(load("str = \"b\"", "TransactSQL", withDialect("BigQuery"))).to.eql([["str", "equal", "b"]]);
      expect(load("str = \"b\"", "MySQL", withDialect("PostgreSQL"))).to.eql([["str", "equal", { field: "b" }]]);
      expect(load("str = \"b\"", "Sqlite", withDialect("PostgreSQL"))).to.eql([["str", "equal", { field: "b" }]]);
      expect(load("str = \"zz\"", "Sqlite", withDialect("PostgreSQL"))).to.eql([["str", "equal", "zz"]]);
    });
  });

  describe("import of constants at the left side from SQL", () => {
    const text = { type: "text" };
    const config = {
      ...BasicConfig,
      fields: {
        str: text,
        num: { type: "number" },
        num2: { type: "number" },
        date: { type: "date" },
        datetime: { type: "datetime" },
        bool: { type: "boolean" },
        color: { type: "select", fieldSettings: { listValues: ["red", "green"] } },
      },
      funcs: BasicFuncs,
    };
    const load = (sql, options) => {
      const { tree, errors } = SqlUtils.loadFromSql(sql, config, options);
      const { fixedTree, fixedErrors } = tree ? Utils.sanitizeTree(tree, config) : {};
      expect(fixedErrors ?? [], sql).to.eql([]);
      return { errors, sql: fixedTree && Utils.sqlFormat(fixedTree, config) };
    };

    it("sides are swapped", () => {
      for (const [sql, expected] of [
        ["5 = num", "num = 5"],
        ["5 <> num", "num <> 5"],
        ["5 != num", "num <> 5"],
        ["5 < num", "num > 5"],
        ["5 <= num", "num >= 5"],
        ["5 > num", "num < 5"],
        ["5 >= num", "num <= 5"],
        ["'x' = str", "str = 'x'"],
        ["'red' = color", "color = 'red'"],
        ["'red' <> color", "color <> 'red'"],
        ["TRUE = bool", "bool = true"],
        ["'x' = LOWER(str)", "LOWER(str) = 'x'"],
        ["'2020-01-02' <= date", "date >= '2020-01-02'"],
        ["TO_DATE('2020-01-02', 'YYYY-MM-DD') < datetime", "datetime > '2020-01-02 00:00:00.000'"],
        ["'' = COALESCE(str, '')", "COALESCE(str, '') = ''"],
        ["'' <> COALESCE(str, '')", "COALESCE(str, '') <> ''"],
        ["NOT (5 < num)", "NOT (num > 5)"],
        ["num = 1 AND 5 < num", "(num = 1 AND num > 5)"],
        ["1 < num AND 5 > num2 OR 'x' = str", "((num > 1 AND num2 < 5) OR str = 'x')"],
      ]) {
        const res = load(sql);
        expect(res.errors, sql).to.eql([]);
        expect(res.sql, sql).to.equal(expected);
      }
    });

    it("name and string in double quotes", () => {
      expect(load("'x' = \"str\"", { database: "Sqlite" })).to.eql({ errors: [], sql: "str = 'x'" });
      expect(load("\"x\" = \"str\"", { database: "Sqlite" })).to.eql({ errors: [], sql: "str = 'x'" });
      expect(load("\"x\" = str", { database: "MySQL" })).to.eql({ errors: [], sql: "str = 'x'" });
    });

    // field `score` with changed config
    const withScore = (score, settings) => ({
      ...config,
      fields: { ...config.fields, score: { type: "number", ...score } },
      settings: { ...config.settings, ...settings },
    });
    const loadWith = (conf, sql) => {
      const { tree, errors } = SqlUtils.loadFromSql(sql, conf);
      const { fixedTree, fixedErrors, nonFixedErrors } = Utils.sanitizeTree(tree, conf);
      expect(fixedErrors, sql).to.eql([]);
      return { errors, sql: Utils.sqlFormat(fixedTree, conf), nonFixedErrors };
    };

    it("operator is checked after NOT is reversed", () => {
      for (const [operator, sql, expected] of [
        ["equal", "NOT (score <> 2)", "score = 2"],
        ["not_equal", "NOT (score = 2)", "score <> 2"],
        ["less_or_equal", "NOT (score > 2)", "score <= 2"],
        ["less_or_equal", "NOT (2 < score)", "score <= 2"],
        ["greater", "NOT (score <= 2)", "score > 2"],
        ["is_null", "NOT (score IS NOT NULL)", "score IS NULL"],
        ["is_not_null", "NOT (score IS NULL)", "score IS NOT NULL"],
        ["not_between", "NOT (score BETWEEN 1 AND 2)", "score NOT BETWEEN 1 AND 2"],
      ]) {
        const reversed = loadWith(withScore({ operators: [operator] }, { reverseOperatorsForNot: true }), sql);
        expect(reversed.errors, sql).to.eql([]);
        expect(reversed.sql, sql).to.equal(expected);
      }
      const conf = withScore({ operators: ["equal"] }, { reverseOperatorsForNot: false });
      expect(loadWith(conf, "num = 1 AND NOT (score <> 2)").errors).to.eql(["Operator not_equal is not supported for field score"]);
    });

    it("constant is reported if the field doesn't allow it", () => {
      for (const showErrorMessage of [false, true]) {
        const conf = withScore({ valueSources: ["field"] }, { showErrorMessage });
        for (const [cond, operator] of [
          ["5 < score", "greater"], ["score > 5", "greater"], ["score = 5", "equal"],
          ["score BETWEEN 5 AND 6", "between"], ["score BETWEEN num AND 5", "between"],
        ]) {
          const { errors, sql } = loadWith(conf, `num = 1 AND ${cond}`);
          expect(errors, cond).to.eql([`Operator "${operator}" doesn't support constant 5 as a value`]);
          expect(sql, cond).to.equal("num = 1");
        }
        expect(loadWith(conf, "num < score").errors).to.eql([]);
        expect(loadWith(conf, "score IS NULL").sql).to.equal("score IS NULL");
      }
    });

    it("constant of a wrong type is reported if validation removes it", () => {
      const sql = "num = 1 AND 'x' < num2";
      const removed = loadWith(withScore({}, { showErrorMessage: false }), sql);
      expect(removed.errors).to.eql(["Value should have JS type number, but got value of type string"]);
      expect(removed.sql).to.equal("num = 1");
      // tip: with this setting the rule is kept, and user can see the error and fix the value
      const kept = loadWith(withScore({}, { showErrorMessage: true }), sql);
      expect(kept.errors).to.eql([]);
      expect(kept.nonFixedErrors.length).to.equal(1);
    });

    it("constant is reported if validation changes it", () => {
      const score = { fieldSettings: { min: 0, max: 10 } };
      const withFields = (showErrorMessage) => {
        const conf = withScore(score, { showErrorMessage, caseValueField: { type: "number", fieldSettings: { max: 10 } } });
        conf.fields.code = { type: "text", fieldSettings: { maxLength: 3 } };
        conf.fields.level = { type: "number", fieldSettings: { max: 10, defaultValue: 1 } };
        conf.fields.custom = { type: "number", fieldSettings: { validateValue: (v) => v < 5 ? null : { error: "Too big", fixedValue: 4 } } };
        conf.fields.colors = { type: "multiselect", fieldSettings: { listValues: ["red", "green"] } };
        return conf;
      };
      const lengthError = "Value abcde should have max length 3 but got 5";
      for (const [cond, error, kept] of [
        ["11 > score", "Value 11 should be from 0 to 10", "score < 11"],
        ["score < 11", "Value 11 should be from 0 to 10", "score < 11"],
        ["-1 < score", "Value -1 should be from 0 to 10", "score > -1"],
        ["score BETWEEN 1 AND 11", "Value 11 should be from 0 to 10", "score BETWEEN 1 AND 11"],
        ["'abcde' = code", lengthError, "code = 'abcde'"],
        ["code <> 'abcde'", lengthError, "code <> 'abcde'"],
        ["level = 11", "Value 11 should be less than or equal to 10", "level = 11"],
        ["5 = custom", "Too big", "custom = 5"],
        ["num BETWEEN 5 AND 1", "Invalid range", "num BETWEEN 5 AND 1"],
      ]) {
        const sql = `num = 1 AND ${cond}`;
        const changed = loadWith(withFields(false), sql);
        expect(changed, cond).to.eql({ errors: [error], sql: "num = 1", nonFixedErrors: [] });
        // tip: with this setting the constant is not changed, and user can see the error
        const visible = loadWith(withFields(true), sql);
        expect(visible.errors, cond).to.eql([]);
        expect(visible.sql, cond).to.equal(`(num = 1 AND ${kept})`);
        expect(visible.nonFixedErrors.length, cond).to.equal(1);
      }
      for (const sql of ["10 >= score", "score BETWEEN 0 AND 10", "code = 'abc'", "level = 10", "custom = 4", "num BETWEEN 1 AND 5"]) {
        expect(loadWith(withFields(false), sql).errors, sql).to.eql([]);
      }
      // value of a case
      const importCases = (sql) => SqlUtils.loadFromSql(sql, withFields(false), { database: "MySQL" }).errors;
      expect(importCases("IF(num = 1, 10, 5)")).to.eql([]);
      expect(importCases("IF(num = 1, 11, 5)")).to.eql(["Value 11 should be less than or equal to 10"]);
    });

    it("condition that can't be used in a rule is reported", () => {
      for (const [cond, error] of [
        ["1 = 1", "Left side of operator = should be a field or function, but got 1"],
        ["'a' <> 'b'", "Left side of operator <> should be a field or function, but got a"],
        ["5 BETWEEN num AND num2", "Left side of operator BETWEEN should be a field or function, but got 5"],
        ["'abc' LIKE '%b%'", "Left side of operator LIKE should be a field or function, but got abc"],
        ["'abc' LIKE str", "Left side of operator LIKE should be a field or function, but got abc"],
        ["'x' IN ('x', 'y')", "Left side of operator IN should be a field or function, but got x"],
        ["5 IS NULL", "Left side of operator IS should be a field or function, but got 5"],
        ["num = NULL", "Can't compare with NULL, use IS NULL"],
        ["NULL <> num", "Can't compare with NULL, use IS NULL"],
        ["str IN ('a', 'b')", "Operator select_any_in is not supported for field str"],
        ["str > 'x'", "Operator greater is not supported for field str"],
        ["'x' > str", "Operator less is not supported for field str"],
        ["LOWER(str) > 'x'", "Operator greater is not supported for field LOWER()"],
      ]) {
        expect(load(`num = 1 AND ${cond}`), cond).to.eql({ errors: [error], sql: "num = 1" });
      }
    });
  });

  describe("import of numeric values of select from SQL", () => {
    const listValuesVariants = [
      [0, 1, 2],
      { 0: "Zero", 1: "One", 2: "Two" },
      [{ value: 0, title: "Zero" }, { value: 1, title: "One" }, { value: 2, title: "Two" }],
    ];
    const getConfig = (fieldSettings, settings) => {
      const status = { type: "select", fieldSettings };
      return {
        ...BasicConfig,
        fields: { status, statuses: { type: "multiselect", fieldSettings }, num: { type: "number" } },
        funcs: {
          ...BasicFuncs,
          GET_STATUS: {
            label: "Get status", sqlFunc: "GET_STATUS", returnType: "select", fieldSettings,
            args: { num: { type: "number", valueSources: ["value", "field"] } },
          },
        },
        settings: { ...BasicConfig.settings, ...settings },
      };
    };
    const load = (sql, conf) => {
      const { tree, errors } = SqlUtils.loadFromSql(sql, conf);
      const { fixedTree, allErrors } = tree ? Utils.sanitizeTree(tree, conf) : {};
      return { errors, allErrors: allErrors ?? [], sql: fixedTree && Utils.sqlFormat(fixedTree, conf) };
    };

    it("value from the list is imported", () => {
      for (const listValues of listValuesVariants) {
        for (const [sql, expected = sql] of [
          ["status = 0"], ["status = 1"], ["status <> 0"], ["status <> 1"],
          ["status != 1", "status <> 1"],
          ["0 = status", "status = 0"], ["1 = status", "status = 1"], ["1 <> status", "status <> 1"],
          ["NOT (status = 1)"],
          ["num = 1 AND status = 0", "(num = 1 AND status = 0)"],
          ["status IN (0, 1)"],
          ["GET_STATUS(num) = 1"],
        ]) {
          expect(load(sql, getConfig({ listValues })), `${sql}, ${JSON.stringify(listValues)}`)
            .to.eql({ errors: [], allErrors: [], sql: expected });
        }
      }
    });

    it("value has type of the field", () => {
      const conf = getConfig({ listValues: [0, 1] });
      const { tree } = SqlUtils.loadFromSql("status = 0", conf);
      const { operator, value, valueSrc, valueType } = Utils.getTree(tree).children1[0].properties;
      expect({ operator, value, valueSrc, valueType }).to.eql({
        operator: "select_equals", value: [0], valueSrc: ["value"], valueType: ["select"]
      });
    });

    it("number is reported if the list has the same value as a string", () => {
      // tip: validation would convert 1 to "1", but `status = 1` and `status = '1'` can match different rows
      for (const showErrorMessage of [false, true]) {
        for (const listValues of [["0", "1"], [{ value: "0", title: "Zero" }, { value: "1", title: "One" }]]) {
          const conf = getConfig({ listValues }, { showErrorMessage });
          for (const [cond, value] of [
            ["status = 1", 1], ["status <> 1", 1], ["1 = status", 1], ["1 <> status", 1], ["status = 0", 0],
            ["NOT (status = 1)", 1], ["GET_STATUS(num) = 1", 1],
          ]) {
            expect(load(`num = 1 AND ${cond}`, conf), cond).to.eql({
              errors: [`Value ${value} is a number, but in the list of allowed values it's a string`],
              allErrors: [], sql: "num = 1"
            });
          }
          expect(load("status = '1'", conf)).to.eql({ errors: [], allErrors: [], sql: "status = '1'" });
          expect(load("GET_STATUS(num) <> '1'", conf)).to.eql({ errors: [], allErrors: [], sql: "GET_STATUS(num) <> '1'" });
        }
      }
      // list with values of different types
      const conf = getConfig({ listValues: [0, "1"] });
      expect(load("status = 0", conf)).to.eql({ errors: [], allErrors: [], sql: "status = 0" });
      expect(load("status = 1", conf).errors.length).to.equal(1);
    });

    it("decimals and big numbers", () => {
      const loadWith = (sql, listValues, more) => load(sql, getConfig({ listValues, ...more }));
      for (const [sql, expected = sql] of [["status = 1.5"], ["status <> -0.5"], ["1.50 = status", "status = 1.5"]]) {
        expect(loadWith(sql, [1.5, -0.5]), sql).to.eql({ errors: [], allErrors: [], sql: expected });
        expect(loadWith(sql, [1], { allowCustomValues: true }), sql).to.eql({ errors: [], allErrors: [], sql: expected });
      }
      expect(loadWith("status = 1.5", ["1.5"]).errors).to.eql(["Value 1.5 is a number, but in the list of allowed values it's a string"]);

      // tip: eg. for a text column in SQLite `status = 1.0` is same as `status = '1.0'`
      for (const [literal, num] of [["1.0", 1], ["1e3", 1000], ["1.5e3", 1500]]) {
        const errors = [`Number ${literal} can't be imported, because it would be changed to ${num}`];
        for (const sql of [`status = ${literal}`, `status <> ${literal}`, `${literal} = status`, `GET_STATUS(num) = ${literal}`]) {
          expect(loadWith(sql, [num]), sql).to.eql({ errors, allErrors: [], sql: undefined });
          expect(loadWith(sql, [1], { allowCustomValues: true }), sql).to.eql({ errors, allErrors: [], sql: undefined });
        }
      }

      for (const literal of ["0.10000000000000001", "1e-400", "1e309", "12345678901234567890", "1.50000000000000000001"]) {
        const errors = [`Number ${literal} can't be imported without losing precision`];
        for (const listValues of [[Number(literal)], [literal], [1]]) {
          expect(loadWith(`status = ${literal}`, listValues, { allowCustomValues: true }), literal).to.eql({ errors, allErrors: [], sql: undefined });
        }
        expect(loadWith(`status = '${literal}'`, [literal])).to.eql({ errors: [], allErrors: [], sql: `status = '${literal}'` });
      }
    });

    it("value that is not in the list is reported", () => {
      for (const listValues of [...listValuesVariants, ["a", "b"]]) {
        for (const [sql, value] of [
          ["status = 3", 3], ["status <> 3", 3], ["3 = status", 3], ["status = -1", -1], ["status = 1.5", 1.5], ["status = 'x'", "x"],
        ]) {
          expect(load(sql, getConfig({ listValues })), `${sql}, ${JSON.stringify(listValues)}`)
            .to.eql({ errors: [`Value ${value} is not in the list of allowed values`], allErrors: [], sql: undefined });
        }
      }
      // tip: with this setting the rule is kept, and user can see the error
      const kept = load("status = 3", getConfig({ listValues: [0, 1] }, { showErrorMessage: true }));
      expect(kept.errors).to.eql([]);
      expect(kept.sql).to.equal("status = 3");
      expect(kept.allErrors.length).to.equal(1);
    });

    it("any value is imported if custom values are allowed", () => {
      const conf = getConfig({ listValues: [0, 1], allowCustomValues: true });
      expect(load("status = 3", conf)).to.eql({ errors: [], allErrors: [], sql: "status = 3" });
    });

    it("value of another type is still reported", () => {
      const conf = getConfig({ listValues: [0, 1] });
      expect(load("status = TRUE", conf).errors).to.eql(["Value should have type select, but got value of type boolean"]);
      expect(load("status = num", conf).errors.length).to.equal(1);
    });
  });

  describe("import of select values with other type than in the list from SQL", () => {
    const getConfig = (listValues, settings) => {
      const fieldSettings = { listValues };
      const arg = { type: "select", valueSources: ["value", "field", "func"], fieldSettings };
      return {
        ...BasicConfig,
        fields: { status: { type: "select", fieldSettings }, num: { type: "number" }, str: { type: "text" } },
        funcs: {
          NEXT: { sqlFunc: "NEXT", returnType: "select", fieldSettings, args: { x: arg } },
          NAME: { sqlFunc: "NAME", returnType: "text", args: { x: arg } },
        },
        settings: { ...BasicConfig.settings, ...settings },
      };
    };
    const load = (sql, conf) => {
      const { tree, errors } = SqlUtils.loadFromSql(sql, conf);
      const { fixedTree, allErrors } = tree ? Utils.sanitizeTree(tree, conf) : {};
      return { errors, allErrors: allErrors ?? [], sql: fixedTree && Utils.sqlFormat(fixedTree, conf) };
    };
    const isString = (value) => `Value '${value}' is a string, but in the list of allowed values it's a number`;
    const isNumber = (value) => `Value ${value} is a number, but in the list of allowed values it's a string`;
    const conditions = (value) => [
      `status = ${value}`, `status <> ${value}`, `${value} = status`, `NOT (status = ${value})`,
      `NEXT(status) = ${value}`, `status = NEXT(${value})`, `status = NEXT(NEXT(${value}))`,
      `str = NAME(${value})`, `NAME(NEXT(${value})) = 'x'`,
    ];

    const expectReported = (cond, conf, error) => {
      const res = load(`num = 1 AND ${cond}`, conf);
      const isArg = /(NEXT|NAME)\([^s]/.test(cond);
      expect(res, cond).to.eql(isArg && conf.settings.showErrorMessage
        // tip: with this setting validation doesn't change arguments of functions
        ? { errors: [], allErrors: [], sql: `(num = 1 AND ${cond})` }
        : { errors: [error], allErrors: [], sql: "num = 1" });
    };

    it("string is reported if the list has the same value as a number", () => {
      // tip: validation would convert "1" to 1, but `status = '1'` and `status = 1` can match different rows
      const lists = [[0, 1, 1.5], [{ value: 0, title: "Zero" }, { value: 1, title: "One" }, { value: 1.5, title: "1.5" }]];
      for (const showErrorMessage of [false, true]) {
        for (const listValues of lists) {
          const conf = getConfig(listValues, { showErrorMessage });
          for (const value of ["0", "1", "1.5"]) {
            for (const cond of conditions(`'${value}'`)) {
              expectReported(cond, conf, isString(value));
            }
          }
        }
      }
    });

    it("number is reported if the list has the same value as a string", () => {
      for (const showErrorMessage of [false, true]) {
        const conf = getConfig(["0", "1", "1.5"], { showErrorMessage });
        for (const value of ["0", "1", "1.5"]) {
          for (const cond of conditions(value)) {
            expectReported(cond, conf, isNumber(value));
          }
        }
      }
    });

    it("value with same type is imported", () => {
      for (const [listValues, value] of [[[0, 1, 1.5], "0"], [[0, 1, 1.5], "1.5"], [["0", "1", "1.5"], "'0'"], [["0", "1", "1.5"], "'1.5'"], [[0, "1"], "0"], [[0, "1"], "'1'"]]) {
        for (const cond of conditions(value)) {
          const { errors, allErrors, sql } = load(cond, getConfig(listValues));
          expect({ errors, allErrors }, cond).to.eql({ errors: [], allErrors: [] });
          expect(sql, cond).to.contain(value);
        }
      }
    });

    it("value of IF() is reported too", () => {
      for (const [listValues, sql, error] of [
        [[1, 2], "IF(num = 1, '1', 2)", isString("1")],
        [["1", "2"], "IF(num = 1, '1', 2)", isNumber("2")],
        [[1, 2], "IF(num = 1, 1, 2)"],
        [["1", "2"], "IF(num = 1, '1', '2')"],
      ]) {
        const conf = getConfig(listValues);
        conf.fields = { ...conf.fields, "!case_value": { type: "case_value", mainWidget: "case_value", fieldSettings: { listValues } } };
        conf.settings = { ...conf.settings, caseValueField: { type: "select", valueSources: ["value"], fieldSettings: { listValues } } };
        const { errors } = SqlUtils.loadFromSql(sql, conf);
        expect(errors, sql).to.eql(error ? [error] : []);
      }
    });
  });

  describe("import of decimals and big numbers from SQL", () => {
    const listValues = [1, 2, 1.5, 0.25, 1000];
    const getConfig = (settings) => ({
      ...BasicConfig,
      fields: {
        str: { type: "text" },
        num: { type: "number" },
        num2: { type: "number" },
        status: { type: "select", fieldSettings: { listValues } },
        tags: { type: "multiselect", fieldSettings: { listValues } },
      },
      funcs: {
        ...BasicFuncs,
        DOUBLE: {
          returnType: "number",
          sqlFunc: "DOUBLE",
          args: { x: { type: "number", valueSources: ["value", "field"] } },
        },
      },
      settings: { ...BasicConfig.settings, ...settings },
    });
    const load = (sql, options, settings) => {
      const config = getConfig(settings);
      const { tree, errors } = SqlUtils.loadFromSql(sql, config, options);
      const { fixedTree, fixedErrors } = tree ? Utils.sanitizeTree(tree, config) : {};
      expect(fixedErrors ?? [], sql).to.eql([]);
      return { errors, sql: fixedTree && Utils.sqlFormat(fixedTree, config) };
    };
    const lostPrecision = (literal) => `Number ${literal} can't be imported without losing precision`;
    const changed = (literal, num) => `Number ${literal} can't be imported, because it would be changed to ${num}`;

    it("decimal is imported as a number", () => {
      for (const [sql, expected = sql] of [
        ["num = 1.5"], ["num <> -1.5"], ["num > 0.1"], ["num = .5", "num = 0.5"], ["1.5 < num", "num > 1.5"],
        ["num BETWEEN 0.5 AND 1.5"], ["num NOT BETWEEN 0.5 AND 2"], ["num = 1.50", "num = 1.5"],
        ["num = 0.30000000000000004"], ["num = 123456789.123456"], ["num = 1.500000000000000000000", "num = 1.5"],
        ["num = 1.5e-10"], ["num = 1.5E-10", "num = 1.5e-10"], ["num = 0.0000001", "num = 1e-7"],
        ["DOUBLE(1.5) = num2", "DOUBLE(1.5) = num2"], ["num = DOUBLE(0.1)"], ["DOUBLE(num2) = 2.5"],
        ["num = 1.5 * num2 + 0.1", "num = (1.5 * num2 + 0.1)"],
      ]) {
        expect(load(sql), sql).to.eql({ errors: [], sql: expected });
      }
      const { tree } = SqlUtils.loadFromSql("num BETWEEN 0.5 AND 1.50", getConfig());
      expect(Utils.getTree(tree).children1[0].properties.value).to.eql([0.5, 1.5]);
    });

    it("integral decimal can be compared with a number field", () => {
      for (const [sql, expected] of [
        ["num = 1.0", "num = 1"], ["num >= 10.00", "num >= 10"], ["num = -0.0", "num = 0"], ["1.0 = num", "num = 1"],
        ["num BETWEEN 1.0 AND 2.0", "num BETWEEN 1 AND 2"], ["num = 1e3", "num = 1000"], ["num < 1.5e+3", "num < 1500"],
        ["DOUBLE(num2) = 1.0", "DOUBLE(num2) = 1"],
      ]) {
        expect(load(sql), sql).to.eql({ errors: [], sql: expected });
      }
    });

    it("big integers", () => {
      for (const num of ["9007199254740991", "9007199254740992", "-9007199254740991", "1000000000000000000", "1000000000000000100"]) {
        expect(load(`num = ${num}`)).to.eql({ errors: [], sql: `num = ${num}` });
      }
      expect(load("num = 007")).to.eql({ errors: [], sql: "num = 7" });
    });

    it("loss of precision is reported", () => {
      for (const literal of [
        "0.10000000000000001", "1e-400", "1e309", "-1e309", "9007199254740993", "12345678901234567890", "12345678901234567890.5",
        // tip: these ones are rounded by the parser
        "0.1234567890123456789", "1.50000000000000000001", "-1.00000000000000000001", "0.99999999999999999999",
      ]) {
        for (const sql of [
          `num = ${literal}`, `${literal} = num`, `num BETWEEN ${literal} AND 5`, `num = DOUBLE(${literal})`,
          `status = ${literal}`, `status IN (${literal}, 2)`, `str = ${literal}`,
        ]) {
          const { errors, sql: res } = load(`num2 = 1 AND ${sql}`);
          expect(errors[0], sql).to.equal(lostPrecision(literal));
          expect(res, sql).to.equal("num2 = 1");
        }
      }
    });

    it("big integral decimal is reported", () => {
      // tip: in SQLite `num = 1000000000000000100.0` matches integer 1000000000000000128, but `num = 1000000000000000100` doesn't
      for (const [literal, num] of [
        ["1000000000000000100.0", "1000000000000000100"], ["1.0000000000000001e18", "1000000000000000100"], ["-1e18", "-1000000000000000000"],
        ["9007199254740992.0", "9007199254740992"], ["1000000000000000000000", "1e+21"],
      ]) {
        for (const sql of [`num = ${literal}`, `${literal} < num`, `num BETWEEN ${literal} AND 5`]) {
          expect(load(sql).errors, sql).to.eql([changed(literal, num)]);
        }
      }
      expect(load("num = 9007199254740991.0")).to.eql({ errors: [], sql: "num = 9007199254740991" });
    });

    it("integral decimal without digits after the point", () => {
      const big = "1000000000000000100";
      for (const database of ["Sqlite", "MySQL", "MariaDB"]) {
        expect(load("num = 5. AND num2 = -7.", { database }), database).to.eql({ errors: [], sql: "(num = 5 AND num2 = -7)" });
        for (const sql of [`num = ${big}.`, `${big}. = num`, `num BETWEEN 1 AND ${big}.`]) {
          expect(load(sql, { database }).errors, `${database}: ${sql}`).to.eql([changed(`${big}.`, big)]);
        }
        expect(load("num = -9007199254740993.", { database }).errors, database).to.eql([lostPrecision("-9007199254740993.")]);
        expect(load(`num = ${big} AND num2 = ${big}.`, { database }), database).to.eql({ errors: [changed(`${big}.`, big)], sql: `num = ${big}` });
        expect(load(`num2 = 5.AND num = ${big}.AND str = '5. ${big}.'`, { database }), database)
          .to.eql({ errors: [changed(`${big}.`, big)], sql: `(num2 = 5 AND str = '5. ${big}.')` });
      }
    });

    it("same number with a point in other places doesn't matter", () => {
      const num = "9007199254740992";
      for (const database of ["Sqlite", "MySQL", "MariaDB"]) {
        for (const [sql, expected] of [
          [`num = ${num} /* ID ${num}. */ AND str = 'same'`, `(num = ${num} AND str = 'same')`],
          [`num = ${num} -- ${num}.\n AND str = 'same'`, `(num = ${num} AND str = 'same')`],
          [`num = ${num} AND str = 'ID ${num}.'`, `(num = ${num} AND str = 'ID ${num}.')`],
          [`SELECT ${num}. FROM t WHERE num = ${num}`, `num = ${num}`],
          [`SELECT ${num}.FROM t WHERE num = -${num} LIMIT ${num}`, `num = -${num}`],
          [`num BETWEEN 5.AND ${num}`, `num BETWEEN 5 AND ${num}`],
        ]) {
          expect(load(sql, { database }), `${database}: ${sql}`).to.eql({ errors: [], sql: expected });
        }
        expect(load(`num = ${num} AND num2 = ${num}.AND str = '${num}.'`, { database }), database)
          .to.eql({ errors: [changed(`${num}.`, num)], sql: `(num = ${num} AND str = '${num}.')` });
      }
      // tip: number without a space after it is supported by parser only for SQLite
      expect(load(`num = ${num}AND str = '${num}.'`, { database: "Sqlite" })).to.eql({ errors: [], sql: `(num = ${num} AND str = '${num}.')` });
      // names can start with a digit
      expect(load(`num = ${num}abc AND num2 = ñ5.x`, { database: "MySQL" }).errors).to.eql([`No config for field ${num}abc`, "No config for field ñ5.x"]);
    });

    it("strings in $$ and names in [] are skipped in the source", () => {
      for (const [before, database] of [["SELECT [it's] FROM t WHERE", "TransactSQL"], ["SELECT $$it's$$ FROM t WHERE", "Postgresql"], ["SELECT $a$it's$a$ FROM t WHERE", "Postgresql"]]) {
        expect(load(`${before} num = 0.9999999999999999999 AND str = 'b'`, { database }), before)
          .to.eql({ errors: [lostPrecision("0.9999999999999999999")], sql: "str = 'b'" });
        expect(load(`${before} num = 1.50000000000000000000 AND str = 'b'`, { database }), before)
          .to.eql({ errors: [], sql: "(num = 1.5 AND str = 'b')" });
      }
    });

    it("big negative numbers", () => {
      // tip: parser changes them to -9007199254740992, -1e+28
      expect(load("num = -9007199254740993").errors).to.eql([lostPrecision("-9007199254740993")]);
      expect(load("num BETWEEN -9999999999999999999999999999.5 AND 5").errors).to.eql([lostPrecision("-9999999999999999999999999999.5")]);
      expect(load("num = -9007199254740992 AND num2 = -9007199254740993")).to.eql({ errors: [lostPrecision("-9007199254740993")], sql: "num = -9007199254740992" });
      expect(load("num = -1000000000000000100")).to.eql({ errors: [], sql: "num = -1000000000000000100" });
      // not found in the source
      const sql = "SELECT 1 /* a /* b */ it's */ FROM t WHERE str = 'b' AND num =";
      expect(load(`${sql} -9007199254740993 AND str = 'c'`)).to.eql({ errors: [lostPrecision("-9007199254740992")], sql: "(str = 'b' AND str = 'c')" });
      expect(load(`${sql} -9999999999999999999999999999.5 AND str = 'c'`)).to.eql({ errors: [lostPrecision("-1e+28")], sql: "(str = 'b' AND str = 'c')" });
    });

    it("index of a value is reported", () => {
      // tip: parser for Snowflake treats .e3 as an index
      expect(load("num = 5.e3 AND num2 = 1", { database: "Snowflake" })).to.eql({ errors: ["Index of array is not supported"], sql: "num2 = 1" });
      expect(load("num = 5.e3", { database: "Sqlite" })).to.eql({ errors: [], sql: "num = 5000" });
    });

    it("name in quotes is not a number", () => {
      for (const [sql, database, field = "1e3"] of [
        ["num = \"1e3\"", "Postgresql"], ["num = `1e3`", "MySQL"], ["num = `1e3`", "MariaDB"], ["num = t.1e3", "MySQL", "t.1e3"],
      ]) {
        expect(load(`num2 = 1 AND ${sql}`, { database }), sql).to.eql({ errors: [`No config for field ${field}`], sql: "num2 = 1" });
      }
      // tip: for SQLite it's a string if there is no such column
      expect(load("num = \"1e3\"", { database: "Sqlite" })).to.eql({ errors: [], sql: "num = '1e3'" });
    });

    it("decimals with same rounded value don't affect each other", () => {
      const [bad, good] = ["1.50000000000000000001", "1.50000000000000000000"];
      expect(load(`SELECT ${bad} FROM t WHERE num = ${good}`)).to.eql({ errors: [], sql: "num = 1.5" });
      expect(load(`num = ${good} AND num2 = ${bad}`)).to.eql({ errors: [lostPrecision(bad)], sql: "num = 1.5" });
      expect(load(`num = ${bad} AND num2 = ${good}`)).to.eql({ errors: [lostPrecision(bad)], sql: "num2 = 1.5" });
      expect(load(`num = ${bad} AND num2 = -1.50000000000000000002`).errors).to.eql([lostPrecision(bad), lostPrecision("-1.50000000000000000002")]);
      // tip: parser can't process decimals with more than 100 digits
      expect(load(`num = 1.5${"0".repeat(120)}`)).to.eql({ errors: [], sql: "num = 1.5" });
    });

    it("rounded decimal is reported even if it's not found in the source", () => {
      for (const [before, database] of [["num2 = 1 /* a /* b */ it's */ AND", "Postgresql"], ["num2 = 1 /* a /* b */ it's */ AND", "TransactSQL"]]) {
        for (const [literal, rounded] of [
          ["1.50000000000000000001", "1.50000000000000000000"], ["0.9999999999999999999", "1.0000000000000000000"], ["-0.99999999999999999999999999999", "-1.00000000000000000000000000000"],
        ]) {
          const { errors, sql } = load(`${before} num = ${literal} AND str = 'b'`, { database });
          expect(errors, `${before} ${literal}`).to.include(lostPrecision(rounded));
          expect(sql, `${before} ${literal}`).to.equal("(num2 = 1 AND str = 'b')");
        }
      }
      expect(load("num = .12345678901234 AND num2 = 1234567890.12345")).to.eql({ errors: [], sql: "(num = 0.12345678901234 AND num2 = 1234567890.12345)" });
    });

    it("digits inside strings, names and comments are not numbers", () => {
      const digits = "1.50000000000000000001";
      for (const [sql, expected] of [
        [`num = 1.5 AND str = '${digits}'`, `(num = 1.5 AND str = '${digits}')`],
        [`str = 'it''s ${digits}' AND num = 1.5`, `(str = 'it\\'s ${digits}' AND num = 1.5)`],
        [`num = 1.5 /* ${digits} */`, "num = 1.5"],
        [`num = 1.5 -- ${digits}`, "num = 1.5"],
        ["str = '1e3 1.000000000000e3 1.5e+000000000000' AND num = 1.5e3", "(str = '1e3 1.000000000000e3 1.5e+000000000000' AND num = 1500)"],
        // tip: same number, but without loss of precision
        ["num = 1.50 AND num2 = 1.50000000000000000000", "(num = 1.5 AND num2 = 1.5)"],
      ]) {
        expect(load(sql), sql).to.eql({ errors: [], sql: expected });
      }
      // tip: quote in a comment doesn't start a string
      for (const [comment, database] of [["# it's", "MySQL"], ["-- it's", "Sqlite"], ["/* it's */", "Postgresql"], ["// it's", "Snowflake"]]) {
        expect(load(`num = 1 ${comment}\n AND num2 = ${digits} AND str = '${digits}'`, { database }), comment)
          .to.eql({ errors: [lostPrecision(digits)], sql: `(num = 1 AND str = '${digits}')` });
      }
      expect(load(`num = 1.5 AND str = 'it\\'s ${digits}'`, { database: "MySQL" }).errors).to.eql([]);
      expect(load(`num = 1.5 AND str = 'a\\' AND num2 = ${digits}`, { database: "Postgresql" }, { sqlDialect: "PostgreSQL" }).errors)
        .to.eql([lostPrecision(digits)]);
    });

    it("integral decimal is reported if type of the literal is important", () => {
      // tip: for a text column in SQLite `status = 1.0` is same as `status = '1.0'`
      for (const [sql, literal, num] of [
        ["status = 1.0", "1.0", 1], ["status IN (1.0, 2)", "1.0", 1], ["status NOT IN (2, 1e3)", "1e3", 1000], ["1e3 = status", "1e3", 1000],
        ["num = DOUBLE(1.0)", "1.0", 1], ["num = 2.0 * num2 + 1", "2.0", 2], ["str = 1.0", "1.0", 1],
        ["IF(num2 = 2, 1.0, 5)", "1.0", 1],
      ]) {
        expect(load(sql).errors[0], sql).to.equal(changed(literal, num));
      }
      expect(load("status = 5.", { database: "Sqlite" }).errors).to.eql([changed("5.", 5)]);
    });

    it("decimal is not converted to a string for a text field", () => {
      for (const num of ["1", "1.5"]) {
        expect(load(`str = ${num}`).errors).to.eql(["Value should have type text, but got value of type number"]);
      }
    });

    it("list with decimals", () => {
      expect(load("status IN (1.5, 2)")).to.eql({ errors: [], sql: "status IN (1.5, 2)" });
      expect(load("status NOT IN (0.25, 1.50)")).to.eql({ errors: [], sql: "status NOT IN (0.25, 1.5)" });
      expect(load("status IN (1.7, 2)").errors).to.eql(["Value 1.7 is not in the list of allowed values"]);
    });

    it("exponential notation is reported if it's an approximate number in the database", () => {
      // tip: for a column of type DECIMAL in MySQL `num = 1.0e3` can match more rows than `num = 1000`
      const cases = [["num = 1.5e3", changed("1.5e3", 1500)], ["num = 0.0000001", changed("0.0000001", "1e-7")]];
      for (const [sql, error] of cases) {
        for (const database of ["MySQL", "MariaDB", "TransactSQL"]) {
          expect(load(sql, { database }).errors, `${sql} ${database}`).to.eql([error]);
        }
        expect(load(sql, undefined, { sqlDialect: "MySQL" }).errors, sql).to.eql([error]);
        for (const [database, sqlDialect] of [["Postgresql"], ["Sqlite"], ["BigQuery"], [undefined, "PostgreSQL"], [undefined, "BigQuery"]]) {
          expect(load(sql, database && { database }, { sqlDialect }).errors, `${sql} ${database} ${sqlDialect}`).to.eql([]);
        }
      }
      // tip: parser returns it as a name
      for (const sql of ["num = 1e3", "1e3 = num"]) {
        expect(load(sql, { database: "MySQL" }).errors, sql).to.eql([changed("1e3", 1000)]);
      }
      expect(load("num = 1e-10", { database: "MySQL" })).to.eql({ errors: [], sql: "num = 1e-10" });
      expect(load("num = 1.5e-10", { database: "MySQL" })).to.eql({ errors: [], sql: "num = 1.5e-10" });
      expect(load("num = 1.5", { database: "MySQL" })).to.eql({ errors: [], sql: "num = 1.5" });
    });
  });

  describe("import of unsupported SQL expressions", () => {
    const load = (sql, options) => SqlUtils.loadFromSql(sql, configs.with_all_types(BasicConfig), options);
    const getRule = (sql, options) => {
      const { tree, errors } = load(sql, options);
      expect(errors, sql).to.eql([]);
      const { field, operator, value } = Utils.getTree(tree).children1[0].properties;
      return [field, operator, ...value];
    };

    for (const database of ["Sqlite", "BigQuery"]) {
      it(`${database}: fallback value of IFNULL is not ignored`, () => {
        for (const sql of ["IFNULL(num, CAST(1 AS INTEGER)) = 1", "IFNULL(num, 1) = 1", "IFNULL(num, 0) = 0", "IFNULL(str, 'a') <> ''", "IFNULL(num) = 1"]) {
          for (const query of [sql, `NOT ${sql}`]) {
            const { tree, errors } = load(query, { database });
            expect(tree, query).to.equal(undefined);
            expect(errors, query).to.not.eql([]);
          }
        }
      });
      it(`${database}: IFNULL can be used instead of COALESCE to check for empty value`, () => {
        for (const func of ["IFNULL", "COALESCE"]) {
          expect(getRule(`${func}(str, '') = ''`, { database })).to.eql(["str", "is_empty"]);
          expect(getRule(`${func}(str, '') <> ''`, { database })).to.eql(["str", "is_not_empty"]);
        }
      });
    }

    const expectError = (sql, options, message) => {
      const { tree, errors } = load(sql, options);
      expect(tree, sql).to.equal(undefined);
      expect(errors.join(), sql).to.contain(message);
    };

    describe("clauses that change the result", () => {
      const select = "SELECT num FROM t WHERE num = 1";
      for (const database of ["Postgresql", "MySQL", "MariaDB", "Sqlite", "TransactSQL", "BigQuery", "Snowflake", "Hive", "Redshift", "Trino"]) {
        it(`${database}: UNION`, () => {
          for (const union of database === "BigQuery" ? ["UNION ALL", "UNION DISTINCT"] : ["UNION", "UNION ALL"]) {
            expectError(`${select} ${union} SELECT num FROM t WHERE num = 2`, { database }, "UNION");
          }
        });
        it(`${database}: HAVING`, () => {
          expectError(`${select} GROUP BY num HAVING COUNT(num) > 1`, { database }, "HAVING");
          expectError("SELECT num FROM t GROUP BY num HAVING num > 1", { database }, "HAVING");
        });
        it(`${database}: query without these clauses is imported`, () => {
          expect(getRule(`${select} GROUP BY num ORDER BY num`, { database })).to.eql(["num", "equal", 1]);
        });
      }
      for (const database of ["Postgresql", "MySQL", "MariaDB", "Redshift"]) {
        it(`${database}: INTERSECT and EXCEPT`, () => {
          for (const op of ["INTERSECT", "EXCEPT"]) {
            expectError(`${select} ${op} SELECT num FROM t WHERE num = 2`, { database }, op);
          }
        });
      }
    });

    describe("COLLATE", () => {
      for (const database of ["MySQL", "MariaDB", "Sqlite", "TransactSQL", "BigQuery", "Snowflake", "Hive", "Trino", "Postgresql", "Redshift"]) {
        it(`${database}: for column`, () => {
          const collation = ["Postgresql", "Redshift"].includes(database) ? "\"C\"" : "utf8_bin";
          for (const sql of [`str COLLATE ${collation} = 'a'`, `str = str COLLATE ${collation}`, `num = 1 OR NOT (str COLLATE ${collation} = 'a')`]) {
            const { tree, errors } = load(sql, { database });
            expect(errors.join(), sql).to.contain("COLLATE");
            const rules = tree ? Utils.getTree(tree).children1 : [];
            expect(rules.map(r => r.properties.field), sql).to.eql(sql.startsWith("num") ? ["num"] : []);
          }
        });
      }
      for (const database of ["MySQL", "MariaDB", "Sqlite"]) {
        it(`${database}: for value`, () => {
          for (const sql of [
            "str = 'a' COLLATE utf8_bin",
            "str LIKE '%a%' COLLATE utf8_bin",
            "str NOT IN ('a' COLLATE utf8_bin, 'b')",
            "str BETWEEN 'a' COLLATE utf8_bin AND 'b'",
            "IF(str = 'a' COLLATE utf8_bin, 'x', 'y')",
          ]) {
            expectError(sql, { database }, "COLLATE");
          }
        });
      }
      it("MySQL: for function and expression in brackets", () => {
        expectError("LOWER(str) COLLATE utf8_bin = 'a'", { database: "MySQL" }, "COLLATE");
        expectError("(str = 'a') COLLATE utf8_bin", { database: "MySQL" }, "COLLATE");
      });
      it("MariaDB: at the end of WHERE", () => {
        expectError("(str = 'a') COLLATE utf8_bin", { database: "MariaDB" }, "COLLATE");
        expectError("str = LOWER('a') COLLATE utf8_bin", { database: "MariaDB" }, "COLLATE");
      });
      it("is allowed in ORDER BY", () => {
        for (const database of ["MySQL", "MariaDB", "Sqlite"]) {
          expect(getRule("SELECT * FROM t WHERE str = 'a' ORDER BY str COLLATE utf8_bin", { database })).to.eql(["str", "equal", "a"]);
        }
      });
      it("is allowed in strings", () => {
        expect(getRule("str = 'a COLLATE utf8_bin'", { database: "MySQL" })).to.eql(["str", "equal", "a COLLATE utf8_bin"]);
      });
    });

    describe("check for empty value if operators are restricted", () => {
      const loadWithOps = (sql, field, operators, settings = {}) => {
        const config = configs.with_all_types(BasicConfig);
        const { tree, errors } = SqlUtils.loadFromSql(sql, {
          ...config,
          fields: { ...config.fields, [field]: { ...config.fields[field], operators } },
          settings: { ...config.settings, ...settings },
        });
        if (!tree) {
          return errors;
        }
        expect(errors, sql).to.eql([]);
        const { properties: { not }, children1: [rule] } = Utils.getTree(tree);
        expect(rule.type).to.equal("rule");
        return [not ? "NOT" : "", rule.properties.operator];
      };
      const nullOps = ["is_null", "is_not_null"];

      for (const func of ["IFNULL", "COALESCE"]) {
        it(`${func} is not converted to a check for NULL for text`, () => {
          for (const op of ["=", "<>"]) {
            const opKey = op === "=" ? "is_empty" : "is_not_empty";
            for (const not of ["", "NOT "]) {
              const errors = [`Operator ${opKey} is not supported for field str`];
              const sql = `${not}${func}(str, '') ${op} ''`;
              expect(loadWithOps(sql, "str", ["equal", ...nullOps]), sql).to.eql(errors);
              expect(loadWithOps(`SELECT IF(${sql}, 'a', 'b')`, "str", ["equal", ...nullOps]), sql).to.eql(errors);
            }
          }
        });
        it(`${func} uses reversed operator if only it is allowed`, () => {
          expect(loadWithOps(`${func}(str, '') = ''`, "str", ["is_not_empty"])).to.eql(["NOT", "is_not_empty"]);
          expect(loadWithOps(`${func}(str, '') <> ''`, "str", ["is_empty"])).to.eql(["NOT", "is_empty"]);
          for (const reverseOperatorsForNot of [true, false]) {
            const settings = { reverseOperatorsForNot };
            expect(loadWithOps(`NOT ${func}(str, '') = ''`, "str", ["is_not_empty"], settings)).to.eql(["", "is_not_empty"]);
            expect(loadWithOps(`NOT ${func}(str, '') = ''`, "str", ["is_empty"], settings)).to.eql(["NOT", "is_empty"]);
          }
        });
        it(`${func} is a check for NULL if value can't be an empty string`, () => {
          expect(loadWithOps(`${func}(num, '') = ''`, "num", nullOps)).to.eql(["", "is_null"]);
          expect(loadWithOps(`${func}(num, '') <> ''`, "num", nullOps)).to.eql(["", "is_not_null"]);
          expect(loadWithOps(`${func}(num, '') = ''`, "num", ["equal"])).to.eql(["Operator is_null is not supported for field num"]);
        });
      }
    });

    it("SELECT is used only if there is no WHERE", () => {
      const { tree, errors } = load("SELECT num = 5 FROM t WHERE num = CAST('1' AS INT)");
      expect(tree).to.equal(undefined);
      expect(errors).to.not.eql([]);
      expect(getRule("SELECT num = 5 FROM t WHERE num = 1")).to.eql(["num", "equal", 1]);
      expect(getRule("SELECT COUNT(str) FROM t WHERE num = 1")).to.eql(["num", "equal", 1]);
      expect(getRule("SELECT num = 5 FROM t")).to.eql(["num", "equal", 5]);
    });
  });

  describe("starts_with and ends_with in ElasticSearch", () => {
    export_checks([configs.with_all_types], "str.startsWith('abc') && str.endsWith('xyz')", "SpEL", {
      "spel": "(str.startsWith('abc') && str.endsWith('xyz'))",
      "elasticSearch": {
        "bool": {
          "must": [
            {
              "prefix": {
                "str": {
                  "value": "abc"
                }
              }
            },
            {
              "wildcard": {
                "str": {
                  "value": "*xyz"
                }
              }
            }
          ]
        }
      }
    });
  });

  describe("ends_with escapes wildcard chars in ElasticSearch", () => {
    export_checks([configs.with_all_types], "str.startsWith('50*') && str.endsWith('5*?')", "SpEL", {
      "elasticSearch": {
        "bool": {
          "must": [
            {
              "prefix": {
                "str": {
                  "value": "50*"
                }
              }
            },
            {
              "wildcard": {
                "str": {
                  "value": "*5\\*\\?"
                }
              }
            }
          ]
        }
      }
    });
  });

  describe("multiselect_contains import works", () => {
    export_checks([configs.with_all_types], "T(CollectionUtils).containsAny(multicolor, {'yellow'})", "SpEL", {
      spel: "T(CollectionUtils).containsAny(multicolor, {'yellow'})",
    });
  });

  describe("multiselect_contains import is backward compatible", () => {
    export_checks([configs.with_all_types], "CollectionUtils.containsAny(multicolor, {'yellow'})", "SpEL", {
      spel: "T(CollectionUtils).containsAny(multicolor, {'yellow'})",
    });
  });
});

describe("query with exclamation operators", () => {
  describe("reverseOperatorsForNot == false", () => {
    export_checks([configs.with_all_types], inits.exclamation_operators_and_negation_groups, "JsonLogic", {
      "logic": inits.exclamation_operators_and_negation_groups
    });
  });
  describe("reverseOperatorsForNot == true", () => {
    export_checks([configs.with_all_types, configs.with_reverse_operators], inits.exclamation_operators_and_negation_groups, "JsonLogic", {
      "logic": inits.exclamation_operators_and_negation_groups_reversed
    });
  });
});

describe("query with exclamation operators in array group", () => {
  describe("reverseOperatorsForNot == false", () => {
    export_checks([configs.with_group_array_cars], inits.with_not_and_neg_in_some, "JsonLogic", {
      "query": "(SOME OF cars HAVE vendor IN (\"Ford\", \"Toyota\")"
        + " && SOME OF cars HAVE NOT (year >= 1995 && year <= 2005)"
        + " && SOME OF cars HAVE model Not Contains \"ggg1\""
        + " && SOME OF cars HAVE NOT (model Not Contains \"ggg2\")"
        + " && SOME OF cars HAVE NOT (model Not Contains \"ggg3\")"
        + " && ALL OF cars HAVE vendor NOT IN (\"Ford\", \"Tesla\")"
        + " && ALL OF cars HAVE NOT (vendor NOT IN (\"BMW\", \"Toyota\"))"
        + " && SOME OF cars HAVE NOT (vendor NOT IN (\"Tesla\", \"Toyota\"))"
        + " && SOME OF cars HAVE NOT (vendor NOT IN (\"Ford\", \"BMW\"))"
        + " && SOME OF cars HAVE vendor NOT IN (\"BMW\", \"Tesla\"))",
      "logic": {
        "and": [
          { "some": [
            { "var": "cars" },
            { "in": [ { "var": "vendor" }, [ "Ford", "Toyota" ] ] }
          ] },
          { "some": [
            { "var": "cars" },
            { "!": { "and": [ { "<=": [ 1995, { "var": "year" }, 2005 ] } ] } }
          ] },
          { "some": [
            { "var": "cars" },
            { "!": { "in": [ "ggg1", { "var": "model" } ] } }
          ] },
          { "some": [
            { "var": "cars" },
            { "!": { "!": { "in": [ "ggg2", { "var": "model" } ] } } }
          ] },
          { "some": [
            { "var": "cars" },
            { "!": { "!": { "in": [ "ggg3", { "var": "model" } ] } } }
          ] },
          { "all": [
            { "var": "cars" },
            { "!": { "in": [ { "var": "vendor" }, [ "Ford", "Tesla" ] ] } }
          ] },
          { "all": [
            { "var": "cars" },
            { "!": { "!": { "in": [ { "var": "vendor" }, [ "BMW", "Toyota" ] ] } } }
          ] },
          { "some": [
            { "var": "cars" },
            { "!": { "!": { "in": [ { "var": "vendor" }, [ "Tesla", "Toyota" ] ] } } }
          ] },
          { "some": [
            { "var": "cars" },
            { "!": { "!": { "in": [ { "var": "vendor" }, [ "Ford", "BMW" ] ] } } }
          ] },
          { "some": [
            { "var": "cars" },
            { "!": { "in": [ { "var": "vendor" }, [ "BMW", "Tesla" ] ] } }
          ] }
        ]
      },
      "mongo": {
        "$and": [
          // some (vendor) Ford,Toyota
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$in": [
                              "$$el.vendor",
                              [
                                "Ford",
                                "Toyota"
                              ]
                            ]
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (year)
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$and": [
                                {
                                  "$gte": [
                                    "$$el.year",
                                    1995
                                  ]
                                },
                                {
                                  "$lte": [
                                    "$$el.year",
                                    2005
                                  ]
                                }
                              ]
                            }
                          },
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (model) ggg1
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$regexFind": {
                                "input": "$$el.model",
                                "regex": "ggg1"
                              }
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (model) ggg2
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$regexFind": {
                              "input": "$$el.model",
                              "regex": "ggg2"
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (model) ggg3
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$regexFind": {
                              "input": "$$el.model",
                              "regex": "ggg3"
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // all (vendor) Ford,Tesla
          {
            "$expr": {
              "$eq": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$in": [
                                "$$el.vendor",
                                [
                                  "Ford",
                                  "Tesla"
                                ]
                              ]
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                {
                  "$size": {
                    "$ifNull": [
                      "$cars",
                      []
                    ]
                  }
                }
              ]
            }
          },
          // all (vendor) BMW,Toyota
          {
            "$expr": {
              "$eq": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$in": [
                              "$$el.vendor",
                              [
                                "BMW",
                                "Toyota"
                              ]
                            ]
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                {
                  "$size": {
                    "$ifNull": [
                      "$cars",
                      []
                    ]
                  }
                }
              ]
            }
          },
          // some (vendor) Tesla,Toyota
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$in": [
                              "$$el.vendor",
                              [
                                "Tesla",
                                "Toyota"
                              ]
                            ]
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (vendor) Ford,BMW
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$in": [
                              "$$el.vendor",
                              [
                                "Ford",
                                "BMW"
                              ]
                            ]
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (vendor) BMW,Tesla
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$in": [
                                "$$el.vendor",
                                [
                                  "BMW",
                                  "Tesla"
                                ]
                              ]
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          }
        ]
      }
    });
  });
  describe("reverseOperatorsForNot == true", () => {
    export_checks([configs.with_group_array_cars, configs.with_reverse_operators], inits.with_not_and_neg_in_some, "JsonLogic", {
      "query": "(SOME OF cars HAVE vendor IN (\"Ford\", \"Toyota\")"
      + " && SOME OF cars HAVE (year < 1995 || year > 2005)"
      + " && SOME OF cars HAVE model Not Contains \"ggg1\""
      + " && SOME OF cars HAVE model Contains \"ggg2\""
      + " && SOME OF cars HAVE NOT (model Not Contains \"ggg3\")"
      + " && ALL OF cars HAVE vendor NOT IN (\"Ford\", \"Tesla\")"
      + " && ALL OF cars HAVE vendor IN (\"BMW\", \"Toyota\")"
      + " && SOME OF cars HAVE vendor IN (\"Tesla\", \"Toyota\")"
      + " && SOME OF cars HAVE vendor IN (\"Ford\", \"BMW\")"
      + " && SOME OF cars HAVE vendor NOT IN (\"BMW\", \"Tesla\"))",
      "logic": inits.with_not_and_neg_in_some_reversed,
      "mongo": {
        "$and": [
          // some (vendor) Ford,Toyota
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$in": [
                              "$$el.vendor",
                              [
                                "Ford",
                                "Toyota"
                              ]
                            ]
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (year)
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$and": [
                                {
                                  "$gte": [
                                    "$$el.year",
                                    1995
                                  ]
                                },
                                {
                                  "$lte": [
                                    "$$el.year",
                                    2005
                                  ]
                                }
                              ]
                            }
                          },
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (model) ggg1
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$regexFind": {
                                "input": "$$el.model",
                                "regex": "ggg1"
                              }
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (model) ggg2
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$regexFind": {
                              "input": "$$el.model",
                              "regex": "ggg2"
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (model) ggg3
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$regexFind": {
                              "input": "$$el.model",
                              "regex": "ggg3"
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // all (vendor) Ford,Tesla
          {
            "$expr": {
              "$eq": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$in": [
                                "$$el.vendor",
                                [
                                  "Ford",
                                  "Tesla"
                                ]
                              ]
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                {
                  "$size": {
                    "$ifNull": [
                      "$cars",
                      []
                    ]
                  }
                }
              ]
            }
          },
          // all (vendor) BMW,Toyota
          {
            "$expr": {
              "$eq": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$in": [
                              "$$el.vendor",
                              [
                                "BMW",
                                "Toyota"
                              ]
                            ]
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                {
                  "$size": {
                    "$ifNull": [
                      "$cars",
                      []
                    ]
                  }
                }
              ]
            }
          },
          // some (vendor) Tesla,Toyota
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$in": [
                              "$$el.vendor",
                              [
                                "Tesla",
                                "Toyota"
                              ]
                            ]
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (vendor) Ford,BMW
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$in": [
                              "$$el.vendor",
                              [
                                "Ford",
                                "BMW"
                              ]
                            ]
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (vendor) BMW,Tesla
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$in": [
                                "$$el.vendor",
                                [
                                  "BMW",
                                  "Tesla"
                                ]
                              ]
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          }
        ]
      }
    });
  });
  describe("exportPreserveGroups == true", () => {
    export_checks([configs.with_group_array_cars, configs.with_export_preserve_groups], inits.with_not_and_neg_in_some, "JsonLogic", {
      "query": "(SOME OF cars HAVE vendor IN (\"Ford\", \"Toyota\")"
        + " && SOME OF cars HAVE NOT (year >= 1995 && year <= 2005)"
        + " && SOME OF cars HAVE model Not Contains \"ggg1\""
        + " && SOME OF cars HAVE NOT (model Not Contains \"ggg2\")"
        + " && SOME OF cars HAVE NOT (model Not Contains \"ggg3\")"
        + " && ALL OF cars HAVE vendor NOT IN (\"Ford\", \"Tesla\")"
        + " && ALL OF cars HAVE NOT (vendor NOT IN (\"BMW\", \"Toyota\"))"
        + " && SOME OF cars HAVE NOT (vendor NOT IN (\"Tesla\", \"Toyota\"))"
        + " && SOME OF cars HAVE NOT (vendor NOT IN (\"Ford\", \"BMW\"))"
        + " && SOME OF cars HAVE vendor NOT IN (\"BMW\", \"Tesla\"))",
      "logic": {
        "and": [
          { "some": [
            { "var": "cars" },
            { "and": [{ "in": [ { "var": "vendor" }, [ "Ford", "Toyota" ] ] }] }
          ] },
          { "some": [
            { "var": "cars" },
            { "!": { "and": [ { "<=": [ 1995, { "var": "year" }, 2005 ] } ] } }
          ] },
          { "some": [
            { "var": "cars" },
            { "and": [{ "!": { "in": [ "ggg1", { "var": "model" } ] } }] }
          ] },
          { "some": [
            { "var": "cars" },
            { "!": { "and": [{ "!": { "in": [ "ggg2", { "var": "model" } ] } }] } }
          ] },
          { "some": [
            { "var": "cars" },
            { "and": [{ "!": { "and": [{ "!": { "in": [ "ggg3", { "var": "model" } ] } }] } }] }
          ] },
          { "all": [
            { "var": "cars" },
            { "and": [{ "!": { "in": [ { "var": "vendor" }, [ "Ford", "Tesla" ] ] } }] }
          ] },
          { "all": [
            { "var": "cars" },
            { "!": { "and": [{ "!": { "in": [ { "var": "vendor" }, [ "BMW", "Toyota" ] ] } }] } }
          ] },
          { "some": [
            { "var": "cars" },
            { "!": { "and": [{ "!": { "in": [ { "var": "vendor" }, [ "Tesla", "Toyota" ] ] } }] } }
          ] },
          { "some": [
            { "var": "cars" },
            { "!": { "and": [{ "!": { "in": [ { "var": "vendor" }, [ "Ford", "BMW" ] ] } }] } }
          ] },
          { "some": [
            { "var": "cars" },
            { "and": [{ "!": { "in": [ { "var": "vendor" }, [ "BMW", "Tesla" ] ] } }] }
          ] }
        ]
      },
      "mongo": {
        "$and": [
          // some (vendor) Ford,Toyota
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$in": [
                              "$$el.vendor",
                              [
                                "Ford",
                                "Toyota"
                              ]
                            ]
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (year)
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$and": [
                                {
                                  "$gte": [
                                    "$$el.year",
                                    1995
                                  ]
                                },
                                {
                                  "$lte": [
                                    "$$el.year",
                                    2005
                                  ]
                                }
                              ]
                            }
                          },
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (model) ggg1
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$regexFind": {
                                "input": "$$el.model",
                                "regex": "ggg1"
                              }
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (model) ggg2
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$not": {
                                "$regexFind": {
                                  "input": "$$el.model",
                                  "regex": "ggg2"
                                }
                              }
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (model) ggg3
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$not": {
                                "$regexFind": {
                                  "input": "$$el.model",
                                  "regex": "ggg3"
                                }
                              }
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // all (vendor) Ford,Tesla
          {
            "$expr": {
              "$eq": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$in": [
                                "$$el.vendor",
                                [
                                  "Ford",
                                  "Tesla"
                                ]
                              ]
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                {
                  "$size": {
                    "$ifNull": [
                      "$cars",
                      []
                    ]
                  }
                }
              ]
            }
          },
          // all (vendor) BMW,Toyota
          {
            "$expr": {
              "$eq": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$not": {
                                "$in": [
                                  "$$el.vendor",
                                  [
                                    "BMW",
                                    "Toyota"
                                  ]
                                ]
                              }
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                {
                  "$size": {
                    "$ifNull": [
                      "$cars",
                      []
                    ]
                  }
                }
              ]
            }
          },
          // some (vendor) Tesla,Toyota
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$not": {
                                "$in": [
                                  "$$el.vendor",
                                  [
                                    "Tesla",
                                    "Toyota"
                                  ]
                                ]
                              }
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (vendor) Ford,BMW
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$not": {
                                "$in": [
                                  "$$el.vendor",
                                  [
                                    "Ford",
                                    "BMW"
                                  ]
                                ]
                              }
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          },
          // some (vendor) BMW,Tesla
          {
            "$expr": {
              "$gt": [
                {
                  "$size": {
                    "$ifNull": [
                      {
                        "$filter": {
                          "input": "$cars",
                          "as": "el",
                          "cond": {
                            "$not": {
                              "$in": [
                                "$$el.vendor",
                                [
                                  "BMW",
                                  "Tesla"
                                ]
                              ]
                            }
                          }
                        }
                      },
                      []
                    ]
                  }
                },
                0
              ]
            }
          }
        ]
      }
    });
  });
});


describe("dual meaning ops", () => {
  describe("(JL) in", () => {
    export_checks([configs.with_all_types, configs.with_allow_any_src_for_all_ops], inits.with_in_ops, "JsonLogic", {
      "logic": inits.with_in_ops,
      "spel": inits.with_in_ops_spel
    });
  });

  describe("(SpEL) contains", () => {
    export_checks([configs.with_all_types, configs.with_allow_any_src_for_all_ops], inits.with_in_ops_spel, "SpEL", {
      "logic": inits.with_in_ops,
      "spel": inits.with_in_ops_spel
    });
  });
});
