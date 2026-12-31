// Shared by the CSS delivery build, no-script invitation and local PNG renderers.
export const palette = Object.freeze({
  'canvas': '#f6f7f5',
  'surface': '#ffffff',
  'subtle': '#eff2ef',
  'ink': '#202823',
  'muted': '#50615a',
  'line': '#cbd3ce',
  'control': '#78877f',
  'accent': '#176554',
  'on-accent': '#ffffff',
  'tint': '#e1efea',
  'focus': '#11644e',
  'danger': '#943b36',
  'danger-bg': '#fff1ef',
  'warn': '#724a0d',
  'warn-bg': '#fbf3e1',
  'chart-two': '#536c80',
  'chart-three': '#806b5b',
});
export const themeCSS = `:root {
  color-scheme: light;
${Object.entries(palette).map(([key,value])=>'  --w-'+key+': '+value+';').join('\n')}
  --w-scrim: rgb(24 35 30 / 48%);
  --w-shadow: rgb(24 35 30 / 13%);
  --w-radius: 10px;
  --w-gutter: clamp(16px, 3vw, 32px);
  --w-display: clamp(1.75rem, 4.5vw, 3.2rem);
}`;
