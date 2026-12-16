// Used to keep compatibility with multiple versions of @mui/material (v5 - v9) and @mui/x-date-pickers (v5 - v9)

// Early MUI v5 releases do not expose @mui/material/version.
import muiPackage from "@mui/material/package.json";
import xdpPackage from "@mui/x-date-pickers/package.json";

const [muiVersion, muiMinor] = muiPackage.version.split(".").map(Number);
export const supportsRenderValue = muiVersion > 7 || (muiVersion === 7 && muiMinor >= 1);
export const xdpVersion = parseInt(xdpPackage.version, 10);

// TextField: `InputProps`, `inputProps` are deprecated since v6 and removed in v9 in favor of `slotProps`
export const textFieldInputProps = (
  input?: Record<string, unknown>,
  htmlInput?: Record<string, unknown>,
) => {
  if (muiVersion >= 6) {
    return {
      slotProps: {
        ...(input ? { input } : {}),
        ...(htmlInput ? { htmlInput } : {}),
      },
    };
  } else {
    return {
      ...(input ? { InputProps: input } : {}),
      ...(htmlInput ? { inputProps: htmlInput } : {}),
    };
  }
};
