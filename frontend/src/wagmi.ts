import { connectorsForWallets } from "@rainbow-me/rainbowkit";
import { injectedWallet } from "@rainbow-me/rainbowkit/wallets";
import { createConfig, http } from "wagmi";
import { CHAIN, RPC_URL } from "./chain";

// RainbowKit 弹窗里显示的钱包
// injectedWallet 表示浏览器插件钱包；已安装的 MetaMask 会被自动识别并单独列出来
const connectors = connectorsForWallets(
  [{ groupName: "浏览器钱包", wallets: [injectedWallet] }],
  {
    appName: "抢红包",
    // 只有手机扫码连接（WalletConnect）才需要 projectId，现在没有用到，所以留空
    // 以后想支持扫码，要去 https://dashboard.reown.com 免费申请
    projectId: "",
  },
);

// wagmi 的全局配置：连哪条链、支持哪些钱包、通过哪个节点读取数据
export const config = createConfig({
  // 支持的链，在 chain.ts 里切换
  chains: [CHAIN],
  connectors,

  // 每条链对应的节点地址，页面通过它读取链上数据
  transports: {
    [CHAIN.id]: http(RPC_URL),
  },
});
