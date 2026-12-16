import { Utils } from "@react-awesome-query-builder/core";
import chai from "chai";

const { expect } = chai;
const { i18n, Validation: { translateValidation } } = Utils;

describe("i18n compatibility", () => {
  const ns = "raqb_i18n_test";

  afterEach(() => {
    i18n.removeResourceBundle("en", ns);
    i18n.removeResourceBundle("ru", ns);
  });

  it("should translate built-in validation messages synchronously", () => {
    expect(translateValidation("INCOMPLETE_LHS", { lng: "en" }))
      .to.equal("Incomplete LHS");
    expect(translateValidation("NO_CONFIG_FOR_FIELD", { lng: "en", field: "<field>" }))
      .to.equal("No config for field &lt;field&gt;");
    expect(translateValidation("VALUE_MIN_CONSTRAINT_FAIL", {
      lng: "en", context: "range", value: 12, fieldSettings: { min: 0, max: 10 },
    })).to.equal("Value 12 should be from 0 to 10");
    expect(translateValidation("BAD_MULTISELECT_VALUES", {
      lng: "en", count: 1, badValues: ["A"],
    })).to.equal("Value A is not in the list of allowed values");
    expect(translateValidation("BAD_MULTISELECT_VALUES", {
      lng: "en", count: 2, badValues: ["A", "B"],
    })).to.equal("Values A and B are not in the list of allowed values");
  });

  it("should translate custom resources and respect overrides and language fallback", () => {
    i18n.addResources("en", ns, { MESSAGE: "Value {{val}}" });
    i18n.addResources("ru", ns, { MESSAGE: "Значение {{val}}" });

    const key = `${ns}:MESSAGE`;
    expect(translateValidation({ key, args: { lng: "ru-RU", val: 42 } }))
      .to.equal("Значение 42");
    expect(translateValidation(key, { lng: "fr", val: 42 }))
      .to.equal("Value 42");

    i18n.addResources("en", ns, { MESSAGE: "Updated {{val}}" });
    expect(translateValidation(key, { lng: "en", val: 42 }))
      .to.equal("Updated 42");
  });

  it("should preserve nested resource merging", () => {
    i18n.addResourceBundle("en", ns, {
      errors: { first: "First", second: "Second" },
    }, true, true);
    i18n.addResourceBundle("en", ns, {
      errors: { first: "Updated" },
    }, true, true);

    expect(i18n.t(`${ns}:errors.first`, { lng: "en" })).to.equal("Updated");
    expect(i18n.t(`${ns}:errors.second`, { lng: "en" })).to.equal("Second");
  });

  it("should not merge resources into inherited built-in objects", () => {
    const original = Object.prototype.toString;
    const marker = "raqbI18nRegressionMarker";
    const before = Object.getOwnPropertyDescriptor(original, marker);

    try {
      i18n.addResourceBundle("en", ns, {
        toString: { [marker]: "Translation" },
      }, true, true);

      expect(Object.getOwnPropertyDescriptor(original, marker)).to.deep.equal(before);
      expect(Object.prototype.hasOwnProperty.call(i18n.getResourceBundle("en", ns), "toString"))
        .to.equal(true);
    } finally {
      if (before) {
        Object.defineProperty(original, marker, before);
      } else {
        Reflect.deleteProperty(original, marker);
      }
    }
  });
});
