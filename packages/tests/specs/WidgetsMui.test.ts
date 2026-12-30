import { TimePicker } from "@mui/x-date-pickers/TimePicker";
import { expect } from "chai";
import { ReactWrapper } from "enzyme";
import * as configs from "../support/configs";
import * as inits from "../support/inits";
import { with_qb_mui, hexToRgbString, sleep } from "../support/utils";
import { getAutocompleteUtils } from "../support/autocomplete";
import Select, { SelectChangeEvent } from "@mui/material/Select";

const {
  with_all_types,
  with_theme_mui,
} = configs;

// v5-7: input.MuiInput-input
// v8+: hidden input.MuiPickersInputBase-input (accessible DOM structure is used by default)
const findPickerInput = (qb: ReactWrapper, widgetSelector: string) => {
  const input = qb.find(`${widgetSelector} input.MuiInput-input`);
  return input.length ? input : qb.find(`${widgetSelector} input.MuiPickersInputBase-input`);
};

const ignoreLogDatePicker = (errText: string) => {
  return errText.includes("The `anchorEl` prop provided to the component is invalid");
};

describe("mui theming", () => {
  it("applies secondary color", async () => {
    await with_qb_mui([with_all_types, with_theme_mui], inits.with_bool, "JsonLogic", (qb) => {
      const boolSwitch = qb.find(".rule--value .MuiSwitch-thumb");
      // for some reason elements are duplicated for MUI
      expect(boolSwitch, "boolSwitch").to.have.length(2);
      const boolSwitchNode = boolSwitch.at(1).getDOMNode();
      const boolSwitchStyle = getComputedStyle(boolSwitchNode);
      expect(boolSwitchStyle.getPropertyValue("color"), "boolSwitch color").to.eq(hexToRgbString("#5e00d7"));
    }, {
      attach: true
    });
  });
});

describe("mui core widgets", () => {
  it("change field with autocomplete", async () => {
    await with_qb_mui(configs.with_struct, inits.with_nested, "JsonLogic", async (qb) => {
      const {
        createCtx,
        setStep,
        expectInput,
        expectOptions,
        expectVisibleOptions,
        selectOption,
        openSelect,
        enterSearch,
        expectOpened,
      } = getAutocompleteUtils("mui", 5);
      createCtx({qb, selectType: "field"});
      const field = qb.find(".rule--field .MuiAutocomplete-root .MuiTextField-root").hostNodes();
      expect(field).to.have.length(1);
      expect(field.hasClass("MuiFormControl-fullWidth")).to.equal(true);
      expectInput("firstName");
      await openSelect();
      expectOptions("login;firstName", {withValues: false});
      expectVisibleOptions("  login;    firstName", {withValues: false});
      await selectOption("firstName", true); // already selected
      expectInput("firstName");
      await openSelect();
      await selectOption("login");
      expectInput("login");
      await openSelect();
      await enterSearch("first");
      expectInput("first");
      expectOpened(true);
      expectVisibleOptions("    firstName", {withValues: false});
    }, {
      ignoreLog: ignoreLogDatePicker,
    });
  });

  it("change field without autocomplete", async () => {
    await with_qb_mui([configs.with_struct, configs.without_field_autocomplete], inits.with_nested, "JsonLogic", (qb, {expect_jlogic}) => {
      const sel = qb.find(".rule--field").find(Select).last();
      sel.prop("onChange")?.({target: {value: "user.login"}} as SelectChangeEvent, null);
      qb.update();
      
      expect_jlogic([null,
        {
          "and": [
            { "==": [ { "var": "user.login" }, "abc" ] },
          ]
        }
      ]);
    }, {
      ignoreLog: ignoreLogDatePicker,
    });
  });
});

describe("mui widgets interactions", () => {

  it("removes a rule only after confirmation", async () => {
    await with_qb_mui([
      configs.with_modified_delete_label,
      (config) => ({
        ...config,
        settings: {
          ...config.settings,
          removeRuleConfirmOptions: { title: "Delete this rule?", okText: "Delete", cancelText: "Keep" },
        },
      }),
    ], inits.with_2_numbers, "JsonLogic", async (qb, {onChange, expect_jlogic}) => {
      const openConfirmation = () => qb.find("button[aria-label='Delete rule']").first().simulate("click");
      const choose = (label: string) => {
        const button = Array.from(document.querySelectorAll<HTMLButtonElement>("[role='dialog'] button"))
          .find(button => button.textContent === label);
        expect(button, `${label} button`).to.exist;
        button?.click();
      };

      openConfirmation();
      choose("Keep");
      await sleep(0);
      expect(onChange.callCount).to.equal(0);

      openConfirmation();
      choose("Delete");
      await sleep(0);
      expect(onChange.callCount).to.equal(1);
      expect_jlogic([null, { "and": [{ "==": [{ "var": "num" }, 3] }] }]);
    });
  });

  it("change date", async () => {
    await with_qb_mui(configs.with_date_and_time, inits.with_date_and_time, "JsonLogic", (qb, {expect_jlogic}) => {
      // open date picker for '2020-05-18'
      const openPickerBtn = qb.find(".rule--widget--DATE button.MuiIconButton-root");
      const dateInput = findPickerInput(qb, ".rule--widget--DATE");
      expect(dateInput, "dateInput").to.have.length(1);
      if (openPickerBtn.length) {
        // desktop mode
        openPickerBtn.simulate("click");
      } else {
        // mobile mode
        // should not happen, see `desktopModeMediaQuery`
        dateInput.simulate("click");
      }

      // click on 3rd week, 2nd day of week (should be sunday, 10 day for default US locale)
      let dayBtn;
      // v9 renamed PickersDay to PickerDay.
      dayBtn = document.querySelector<HTMLElement>(
        ".MuiDateCalendar-root"
        + " .MuiDayCalendar-monthContainer"
        + " .MuiDayCalendar-weekContainer:nth-child(3)"
        + " > :is(.MuiPickerDay-root, .MuiPickersDay-root):nth-child(2)"
      );
      // v5
      if (!dayBtn) {
        dayBtn = document.querySelector<HTMLElement>(
          ".MuiCalendarPicker-root" 
          + " .MuiDayPicker-monthContainer"
          + " .MuiDayPicker-weekContainer:nth-child(3)" 
          + " > .MuiPickersDay-root:nth-child(2)" 
        );
      }
      expect(dayBtn, "dayBtn").to.exist;
      expect(dayBtn?.innerText, "dayBtn").to.eq("11");
      dayBtn?.click();

      // now input should be '2020-05-11'
      const dateInputValue = dateInput.getDOMNode().getAttribute("value");
      expect(dateInputValue, "dateInputValue").to.eq("11.05.2020");

      expect_jlogic([null,
        {
          "or": [{
            "datetime==": [ { "var": "datetime" }, "2020-05-18T21:50:01.000Z" ]
          }, {
            "and": [{
              "date==": [ {  "var": "date" }, "2020-05-11T00:00:00.000Z" ]
            }, {
              "==": [ { "var": "time" }, 3000 ]
            }]
          }]
        }
      ]);
    }, {
      ignoreLog: ignoreLogDatePicker,
    });
  });

  it("change time value", async function() {
    await with_qb_mui(configs.with_all_types, inits.with_time, "JsonLogic", (qb, {expect_jlogic}) => {
      const timeInput = findPickerInput(qb, ".rule--widget--TIME");
      expect(timeInput, "timeInput").to.have.length(1);
      timeInput.simulate("click");
      const clockPicker = document.querySelector<HTMLElement>(".MuiClockPicker-root");
      const clockBtn = qb.find(".rule--widget--TIME .MuiInputAdornment-root .MuiButtonBase-root");
      let changeIndex = 0;
      if (clockPicker) {
        // v5 mobile mode
        // should not happen, see `desktopModeMediaQuery`
        if (window?.matchMedia?.("(pointer:none)")?.matches) {
          throw new Error("Pointer media feature is neither coarse nor fine");
        }
        this.skip();
      } else if ("renderInput" in qb.find(TimePicker).props()) {
        // v5 also has an open button, but uses an analog clock. Edit the masked input.
        timeInput.simulate("change", { target: { value: "10:30" } });
      } else {
        // v6+ desktop mode
        expect(clockBtn.length, "clock button").to.be.greaterThan(0);
        clockBtn.last().simulate("click");
        const dclockPicker = document.querySelector<HTMLElement>(".MuiMultiSectionDigitalClock-root");
        expect(dclockPicker, "dclockPicker").to.exist;

        const hourBtn = document.querySelector<HTMLElement>(
          ".MuiMultiSectionDigitalClock-root" 
          + " > .MuiMultiSectionDigitalClockSection-root:nth-child(1)" 
          + " > .MuiMenuItem-root:nth-child(11)" 
        );
        expect(hourBtn, "hourBtn").to.exist;
        expect(hourBtn?.innerText, "hourBtn").to.eq("10");
        hourBtn?.click();

        const minBtn = document.querySelector<HTMLElement>(
          ".MuiMultiSectionDigitalClock-root" 
          + " > .MuiMultiSectionDigitalClockSection-root:nth-child(2)" 
          + " > .MuiMenuItem-root:nth-child(7)" 
        );
        expect(minBtn, "minBtn").to.exist;
        expect(minBtn?.innerText, "minBtn").to.eq("30");
        minBtn?.click();

        // tip: since v9 there is also "Cancel" button before "OK" button
        const okBtn = Array.from(document.querySelectorAll<HTMLElement>(
          ".MuiPickersLayout-root"
          + " .MuiDialogActions-root" 
          + " .MuiButton-root" 
        )).pop();
        expect(okBtn, "okBtn").to.exist;
        okBtn?.click();

        const timeInputValue = timeInput.getDOMNode().getAttribute("value");
        expect(timeInputValue, "timeInputValue").to.eq("10:30");

        // for v6 onChange is fired 2 times: on hour change and on time change
        changeIndex = 1;
      }
      
      expect_jlogic([null,
        { "and": [{ "==": [ { "var": "time" }, 60*60*10+60*30 ] }] }
      ], changeIndex);
    }, {
      ignoreLog: ignoreLogDatePicker,
    });
  });

});

describe("mui IconButton accessibility - aria-label", () => {
  // When deleteLabel is defined it is used as the aria-label for icon buttons
  it("delete button label is used as aria-label", async () => {
    await with_qb_mui(configs.with_modified_delete_label,
      inits.with_number,
      "JsonLogic",
      () => {
        const deleteBtn = document.querySelector<HTMLElement>(
          ".rule--header .MuiIconButton-root" 
        );
        expect(deleteBtn, "deleteBtn").to.exist;
        const ariaLabel = deleteBtn?.getAttribute("aria-label");
        expect(ariaLabel).to.eq("Delete rule");
      }
    );
  });

  // When deleteLabel is not defined icon buttons do not have an aria-label
  it("delete button with no label defined has no aria-label", async () => {
    await with_qb_mui(configs.with_no_delete_label,
      inits.with_number,
      "JsonLogic",
      () => {
        const deleteBtn = document.querySelector<HTMLElement>(
          ".rule--header .MuiIconButton-root" 
        );
        expect(deleteBtn, "deleteBtn").to.exist;
        expect(deleteBtn?.hasAttribute("aria-label")).to.eq(false);
      }
    );
  });
});

describe("mui Autocomplete accessibility - aria-label", () => {
  // Autocomplete uses fieldPlaceholder from config as the aria-label
  it("fieldPlaceholder is used as aria-label", async () => {
    await with_qb_mui(configs.with_modified_field_placeholder,
      inits.with_number,
      "JsonLogic",
      () => {
        const fieldCombo = document.querySelector<HTMLElement>(
          ".rule--field .MuiAutocomplete-input"
        );
        expect(fieldCombo, "field combobox").to.exist;
        const ariaLabel = fieldCombo?.getAttribute("aria-label");
        expect(ariaLabel).to.eq("autocomplete placeholder");
      }
    );
  });

  // When fieldPlaceholder is not defined Autocompletes do not have an aria-label
  it("select field combobox has no aria-label when fieldPlaceholder is not defined", async () => {
    await with_qb_mui(configs.with_no_field_placeholder,
      inits.with_number,
      "JsonLogic",
      () => {
        const fieldCombo = document.querySelector<HTMLElement>(
          ".rule--field .MuiAutocomplete-input"
        );
        expect(fieldCombo, "field combobox").to.exist;
        expect(fieldCombo?.hasAttribute("aria-label")).to.eq(false);
      }
    );
  });
});
