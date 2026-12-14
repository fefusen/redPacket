import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import { usePublicClient } from "wagmi";
import { CHAIN } from "./chain";
import {
  RED_PACKET_ABI,
  RED_PACKET_ADDRESS,
  RED_PACKET_DEPLOY_BLOCK,
} from "./contract";

// 每次最多查询多少个区块。公共节点一次最多允许 50000 个，这里留一点余量
const BLOCK_RANGE = 40_000n;

// 一条领取记录
export type Claim = { user: Address; amount: bigint };

// 一个红包的历史：发出时的总金额、总份数，以及所有领取记录
export type PacketHistory = {
  totalAmount: bigint;
  totalCount: bigint;
  claims: Claim[];
};

// 从合约事件里整理出每个红包的历史
// 合约只保存"剩余"的金额和份数，也没有保存每个人领了多少，所以这些要从事件里读
export function usePacketHistory() {
  const client = usePublicClient({ chainId: CHAIN.id });

  return useQuery({
    queryKey: ["packetHistory", RED_PACKET_ADDRESS],
    enabled: client !== undefined,
    queryFn: async () => {
      // 红包编号 => 历史
      const history = new Map<bigint, PacketHistory>();
      // cacheTime: 0 表示不用缓存，保证拿到最新的区块号
      const latest = await client!.getBlockNumber({ cacheTime: 0 });

      // 从部署区块开始，一段一段地查到最新区块，事件按发生的先后顺序排列
      for (let from = RED_PACKET_DEPLOY_BLOCK; from <= latest; from += BLOCK_RANGE) {
        const end = from + BLOCK_RANGE - 1n;
        const events = await client!.getContractEvents({
          address: RED_PACKET_ADDRESS,
          abi: RED_PACKET_ABI,
          fromBlock: from,
          toBlock: end < latest ? end : "latest", // 最后一段直接查到最新
          strict: true, // 只保留能完整解析的事件
        });

        for (const event of events) {
          if (event.eventName === "PacketCreated") {
            const { id, amount, count } = event.args;
            history.set(id, { totalAmount: amount, totalCount: count, claims: [] });
          } else if (event.eventName === "PacketReceived") {
            const { id, user, amount } = event.args;
            history.get(id)?.claims.push({ user, amount });
          }
        }
      }
      return history;
    },
  });
}

// 找出手气最佳：金额最高的那一条；金额相同时，先领的优先
export function findLuckiest(claims: Claim[]): Claim | undefined {
  return claims.reduce<Claim | undefined>(
    (best, claim) => (!best || claim.amount > best.amount ? claim : best),
    undefined,
  );
}
