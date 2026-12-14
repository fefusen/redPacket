import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import { usePublicClient } from "wagmi";
import { hardhat } from "wagmi/chains";
import {
  RED_PACKET_ABI,
  RED_PACKET_ADDRESS,
  RED_PACKET_DEPLOY_BLOCK,
} from "./contract";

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
  const client = usePublicClient({ chainId: hardhat.id });

  return useQuery({
    queryKey: ["packetHistory", RED_PACKET_ADDRESS],
    enabled: client !== undefined,
    queryFn: async () => {
      // 一次取回合约的所有事件，按发生的先后顺序排列
      const events = await client!.getContractEvents({
        address: RED_PACKET_ADDRESS,
        abi: RED_PACKET_ABI,
        fromBlock: RED_PACKET_DEPLOY_BLOCK,
        strict: true, // 只保留能完整解析的事件
      });

      // 红包编号 => 历史
      const history = new Map<bigint, PacketHistory>();
      for (const event of events) {
        if (event.eventName === "PacketCreated") {
          const { id, amount, count } = event.args;
          history.set(id, { totalAmount: amount, totalCount: count, claims: [] });
        } else if (event.eventName === "PacketReceived") {
          const { id, user, amount } = event.args;
          history.get(id)?.claims.push({ user, amount });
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
