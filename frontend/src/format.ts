import { formatEther } from "viem";

// 把 wei 换算成 ETH，最多显示 6 位小数，多余的直接舍去（不四舍五入，避免显示得比实际多）
export function formatAmount(wei: bigint): string {
  const [integer, decimals = ""] = formatEther(wei).split(".");
  const short = decimals.slice(0, 6).replace(/0+$/, ""); // 去掉末尾多余的 0

  // 金额不是 0，但小到 6 位小数也显示不出来
  if (wei > 0n && integer === "0" && short === "") return "<0.000001";
  return short ? `${integer}.${short}` : integer;
}

// 缩短地址，例如 0xf39F…2266
export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}
