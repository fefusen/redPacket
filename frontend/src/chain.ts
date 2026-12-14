import type { Chain } from "viem";
import { hardhat, sepolia } from "wagmi/chains";

// 页面使用哪个网络，只需要改这一行：
//   "hardhat"：本地链，先用 `pnpm hardhat node` 启动
//   "sepolia"：Sepolia 测试网，先在 contract.ts 里填好合约地址和部署区块号
export const NETWORK = "hardhat" as "hardhat" | "sepolia";

// 每个网络的链信息、节点地址和页面上显示的名字
const networks: Record<typeof NETWORK, { chain: Chain; rpcUrl: string; name: string }> = {
  hardhat: {
    chain: hardhat,
    rpcUrl: "http://127.0.0.1:8545",
    name: "Hardhat 本地网络",
  },
  sepolia: {
    chain: sepolia,
    // 免费的公共节点，不需要 API Key
    // 前端代码所有人都能看到，所以不要把自己的私有 RPC 地址写在这里
    rpcUrl: "https://ethereum-sepolia-rpc.publicnode.com",
    name: "Sepolia 测试网",
  },
};

// 当前使用的链、节点地址和名字，其他文件都从这里引入
export const CHAIN = networks[NETWORK].chain;
export const RPC_URL = networks[NETWORK].rpcUrl;
export const NETWORK_NAME = networks[NETWORK].name;
