# @react-awesome-query-builder/mui

[![npm](https://img.shields.io/npm/v/@react-awesome-query-builder/mui.svg)](https://www.npmjs.com/package/@react-awesome-query-builder/mui)

This package provides [MUI](https://mui.com/) widgets.

## Installation

For MUI v9 with X Date Pickers v9, install the UI libraries and Moment date adapter dependency.
```
npm i @mui/material@^9 @mui/system@^9 @mui/icons-material@^9 @mui/x-date-pickers@^9 @emotion/react @emotion/styled moment
```

Install:
```
npm i @react-awesome-query-builder/mui --save
```

## Usage

Use `MuiConfig`. 

See [minimal example in readme](https://github.com/ukrbublik/react-awesome-query-builder#usage) with modifications at top:
```js
// >>>
import type { JsonGroup, Config, ImmutableTree, BuilderProps } from '@react-awesome-query-builder/mui'; // for TS example
import { Query, Builder, Utils as QbUtils } from '@react-awesome-query-builder/mui';
import { MuiConfig, MuiWidgets } from '@react-awesome-query-builder/mui';
import '@react-awesome-query-builder/mui/css/styles.css';
const InitialConfig = MuiConfig;
// <<<
```
