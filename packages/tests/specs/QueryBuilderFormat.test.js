import { Utils } from "@react-awesome-query-builder/core";
import { BasicConfig } from "@react-awesome-query-builder/ui";
import { expect } from "chai";

const config = Utils.ConfigUtils.extendConfig({
  ...BasicConfig,
  fields: {
    price: {type: "number", fieldName: "unit_price"},
    discount: {type: "number"},
    title: {type: "text"},
  },
});

describe("queryBuilderFormat", () => {
  it("exports nested groups and tracks fields used on either side of a rule", () => {
    const tree = Utils.loadTree({
      id: "root",
      type: "group",
      children1: [
        {
          id: "price-limit",
          type: "rule",
          properties: {field: "price", operator: "less", value: [100], valueSrc: ["value"], valueType: ["number"]},
        },
        {
          id: "price-group",
          type: "group",
          properties: {conjunction: "OR", not: true},
          children1: [{
            id: "field-compare",
            type: "rule",
            properties: {field: "price", operator: "greater", value: ["discount"], valueSrc: ["field"], valueType: ["number"]},
          }],
        },
        {id: "empty-group", type: "group"},
      ],
    });

    expect(JSON.parse(JSON.stringify(Utils.queryBuilderFormat(tree, config)))).to.deep.equal({
      id: "root",
      condition: "AND",
      usedFields: ["price", "discount"],
      rules: [
        {
          id: "price-limit",
          fieldName: "unit_price",
          type: "number",
          input: "number",
          operator: "less",
          values: [{type: "number", value: 100}],
        },
        {
          id: "price-group",
          condition: "OR",
          not: true,
          rules: [{
            id: "field-compare",
            fieldName: "unit_price",
            type: "number",
            input: "number",
            operator: "greater",
            values: [{type: "number", value: "discount"}],
          }],
        },
      ],
    });
  });

  it("returns undefined when an incomplete range is the only rule", () => {
    const tree = Utils.loadTree({
      id: "root",
      type: "group",
      children1: [{
        id: "range",
        type: "rule",
        properties: {field: "price", operator: "between", value: [10], valueSrc: ["value"], valueType: ["number"]},
      }],
    });

    expect(Utils.queryBuilderFormat(tree, config)).to.equal(undefined);
  });

  it("exports proximity options with both operands", () => {
    const tree = Utils.loadTree({
      id: "root",
      type: "group",
      children1: [{
        id: "near",
        type: "rule",
        properties: {
          field: "title",
          operator: "proximity",
          value: ["one", "two"],
          valueSrc: ["value", "value"],
          valueType: ["text", "text"],
          operatorOptions: {proximity: 3},
        },
      }],
    });

    const result = JSON.parse(JSON.stringify(Utils.queryBuilderFormat(tree, config)));
    expect(result.rules).to.deep.equal([{
      id: "near",
      fieldName: "title",
      type: "text",
      input: "text",
      operator: "proximity",
      operatorOptions: {proximity: 3},
      values: [{type: "text", value: "one"}, {type: "text", value: "two"}],
    }]);
  });
});
