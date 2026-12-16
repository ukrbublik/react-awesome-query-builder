import React, {useCallback, useState} from "react";
import ReactDOM from "react-dom";
import {act} from "react-dom/test-utils";
import {BasicConfig, Query, Utils} from "@react-awesome-query-builder/ui";
import {expect} from "chai";


describe("controlled Query (#1333)", () => {
  [false, true].forEach(strict => {
    it(`updates value and notifies once after commit (StrictMode=${strict})`, () => {
      const config = {
        ...BasicConfig,
        fields: {
          name: {label: "Name", type: "text"},
        },
      };
      const rootId = Utils.uuid();
      const ruleId = Utils.uuid();
      const makeTree = value => Utils.loadTree({
        id: rootId,
        type: "group",
        properties: {conjunction: "AND", not: false},
        children1: [{
          id: ruleId,
          type: "rule",
          properties: {
            field: "name",
            operator: "equal",
            value: [value],
            valueSrc: ["value"],
            valueType: ["text"],
          },
        }],
      });
      const treeA = makeTree("A");
      const treeB = makeTree("B");
      const getValue = tree => tree.getIn(["children1", ruleId, "properties", "value", 0]);
      const container = document.createElement("div");
      document.body.appendChild(container);
      const getDisplayedValue = () => container.querySelector("input").value;
      const changes = [];

      // Keep all Query props except value stable, as in the issue's repro.
      const renderBuilder = ({tree, actions}) => (
        <>
          <input value={getValue(tree)} readOnly />
          <button id="edit-c" onClick={() => actions.setValue([rootId, ruleId], 0, "C", "text")}>Edit C</button>
        </>
      );

      function App() {
        const [value, setValue] = useState(treeA);
        const onChange = useCallback(tree => {
          changes.push([getValue(tree), getDisplayedValue()]);
          // Echo the tree from onChange back to the controlled Query.
          setValue(tree);
        }, []);

        return (
          <>
            <button id="load-b" onClick={() => setValue(treeB)}>Load B</button>
            <button id="load-equal-b" onClick={() => setValue(makeTree("B"))}>Load equal B</button>
            <button id="load-a" onClick={() => setValue(treeA)}>Load A</button>
            <Query {...config} value={value} renderBuilder={renderBuilder} onChange={onChange} />
          </>
        );
      }

      const click = id => act(() => container.querySelector(id).click());
      try {
        act(() => {
          ReactDOM.render(strict ? <React.StrictMode><App /></React.StrictMode> : <App />, container);
        });
        expect(getDisplayedValue()).to.equal("A");
        expect(changes).to.deep.equal([]);

        click("#load-b");
        expect(getDisplayedValue()).to.equal("B");
        expect(changes).to.deep.equal([["B", "B"]]);

        click("#load-equal-b");
        expect(getDisplayedValue()).to.equal("B");
        expect(changes).to.deep.equal([["B", "B"]]);

        click("#load-a");
        expect(getDisplayedValue()).to.equal("A");
        expect(changes).to.deep.equal([["B", "B"], ["A", "A"]]);

        click("#edit-c");
        expect(getDisplayedValue()).to.equal("C");
        expect(changes).to.deep.equal([["B", "B"], ["A", "A"], ["C", "C"]]);
      } finally {
        act(() => {
          ReactDOM.unmountComponentAtNode(container);
        });
        container.remove();
      }
    });
  });
});
