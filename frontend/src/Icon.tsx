// 每个图标对应的 SVG 路径，画布大小是 24 × 24
const paths = {
  packet: "M5 4h14v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4Zm0 3c0 3 3.1 5 7 5s7-2 7-5m-7 5v3",
  wallet: "M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-2M3 7h15a2 2 0 0 1 2 2m1 0h-5a3 3 0 0 0 0 6h5V9Zm-5 3h.01",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  chevron: "m6 9 6 6 6-6",
  eth: "M12 2 5.5 12 12 16l6.5-4L12 2Zm0 0v14M5.5 12 12 9l6.5 3M5.5 15 12 22l6.5-7",
  grid: "M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z",
  spark: "M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2Z",
  equal: "M5 9h14M5 15h14",
  clock: "M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  switch: "M3 8h16m-4-4 4 4-4 4M21 16H5m4-4-4 4 4 4",
};

// 通用图标组件，用法：<Icon name="wallet" />
// 图标只起装饰作用，所以用 aria-hidden 让读屏软件跳过
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
