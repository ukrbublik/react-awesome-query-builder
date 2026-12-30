import { expect } from "chai";
import {
  with_qb_ant, with_qb_mui, with_qb_material, with_qb_fluent, sleep
} from "../support/utils";

// Titles can be numbers in JS code, see issue #1249
const listValues = [
  { value: "a", title: 25 },
  { value: "b", title: 10 },
  { value: "c", title: "Three" },
];
const treeValues = [
  { value: "a", title: 25 },
  { value: "b", title: 10, children: [
    { value: "c", title: "Three" },
  ] },
];

const withField = (type, fieldSettings) => (BasicConfig) => ({
  ...BasicConfig,
  settings: {
    ...BasicConfig.settings,
    // tip: list values in this test don't have `groupTitle`, it should be ignored
    listKeysForSearch: ["title", "value", "groupTitle"],
  },
  fields: {
    field: {
      label: "Field",
      type,
      valueSources: ["value"],
      fieldSettings,
    },
  },
});

const single = { "and": [{ "==": [{ "var": "field" }, "c"] }] };
const multiple = { "and": [{ "all": [{ "var": "field" }, { "in": [{ "var": "" }, ["c"]] }] }] };

const getVisibleTexts = (selector) => (
  Array.from(document.querySelectorAll(selector))
    .filter(el => el.getClientRects().length > 0)
    .map(el => el.textContent.replace(/[\uE000-\uF8FF]/g, "").trim()) // remove icons
);

const search = async (qb, inputSelector, text) => {
  qb.update();
  qb.find(inputSelector).hostNodes().last().simulate("change", { target: { value: text } });
  await sleep(200);
  qb.update();
};

// `open` opens dropdown (if it's not opened by typing)
// `useSearchKeys` - set false for tree widgets, they search only by title and ignore `listKeysForSearch`
const testSearch = (with_qb_skin, {type, fieldSettings, value, open, input, option, textOptions, useSearchKeys = true}) => async () => {
  await with_qb_skin(withField(type, fieldSettings), value, "JsonLogic", async (qb, {consoleData}) => {
    if (open) {
      qb.find(open).hostNodes().last().simulate("click");
      await sleep(200);
    }
    await search(qb, input, "2");
    expect(getVisibleTexts(option), "search by numeric title").to.eql(["25"]);
    await search(qb, input, "thr");
    expect(getVisibleTexts(option), "search by text title").to.eql(textOptions ?? ["Three"]);
    if (useSearchKeys) {
      await search(qb, input, "und"); // part of "undefined"
      expect(getVisibleTexts(option), "search by missing key").to.eql([]);
    }
    const labelErrors = consoleData.error.filter(e => e.includes("getOptionLabel"));
    expect(labelErrors, "errors about non-string labels").to.eql([]);
  });
};

describe("search in list values with numeric titles", () => {
  describe("antd", () => {
    const input = ".rule--value input.ant-select-selection-search-input";
    const option = ".ant-select-item-option-content";
    const treeOption = ".ant-select-tree-title";

    it("multiselect", async () => {
      await with_qb_ant(withField("multiselect", { listValues }), multiple, "JsonLogic", (qb) => {
        // tip: typing in this widget causes benign "ResizeObserver loop" error in Chrome, which fails the test
        const w = qb.find("MultiSelectWidget").instance();
        const searchTitles = (text) => w.options
          .filter(({props}) => w.filterOption(text, props))
          .map(({props}) => props.children);
        expect(searchTitles("2")).to.eql([25]);
        expect(searchTitles("thr")).to.eql(["Three"]);
      });
    });
    it("multiselect with showSearch", testSearch(with_qb_ant, {
      type: "multiselect", fieldSettings: { listValues, showSearch: true }, value: multiple, input, option
    }));
    it("select with showSearch", testSearch(with_qb_ant, {
      type: "select", fieldSettings: { listValues, showSearch: true }, value: single, input, option
    }));
    it("select with showSearch in customProps", testSearch(with_qb_ant, {
      type: "select", fieldSettings: { listValues, customProps: { showSearch: true } }, value: single, input, option
    }));
    it("treemultiselect", testSearch(with_qb_ant, {
      type: "treemultiselect", fieldSettings: { treeValues }, value: multiple, input, option: treeOption, textOptions: ["10", "Three"], useSearchKeys: false
    }));
    it("treeselect", testSearch(with_qb_ant, {
      type: "treeselect", fieldSettings: { treeValues, customProps: { showSearch: true } }, value: single, input, option: treeOption, textOptions: ["10", "Three"], useSearchKeys: false
    }));
  });

  for (const [name, with_qb_skin] of [["mui", with_qb_mui], ["material", with_qb_material]]) {
    describe(name, () => {
      const input = ".rule--value .MuiAutocomplete-root input";
      const option = ".MuiAutocomplete-option";

      it("multiselect", testSearch(with_qb_skin, {
        type: "multiselect", fieldSettings: { listValues, showSearch: true }, value: multiple, input, option
      }));
      it("select", testSearch(with_qb_skin, {
        type: "select", fieldSettings: { listValues, showSearch: true }, value: single, input, option
      }));
    });
  }

  describe("fluent", () => {
    const open = ".rule--value .ms-Dropdown";
    const input = "input.ms-SearchBox-field";
    const option = ".ms-Dropdown-item";

    it("multiselect", testSearch(with_qb_fluent, {
      type: "multiselect", fieldSettings: { listValues, showSearch: true }, value: multiple, open, input, option
    }));
    it("select", testSearch(with_qb_fluent, {
      type: "select", fieldSettings: { listValues, showSearch: true }, value: single, open, input, option
    }));
  });
});
