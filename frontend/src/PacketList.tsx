import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Address } from "viem";
import { useReadContract, useWatchContractEvent } from "wagmi";
import { CHAIN, NETWORK_NAME } from "./chain";
import { RED_PACKET_ABI, RED_PACKET_ADDRESS } from "./contract";
import { Icon } from "./Icon";
import { PacketCard } from "./PacketCard";
import { usePacketHistory } from "./usePacketHistory";

// 当前时间，单位秒
const getNow = () => Math.floor(Date.now() / 1000);

// 红包列表，最新的排在最前面
export function PacketList({ user }: { user: Address }) {
  const queryClient = useQueryClient();

  // 每秒更新一次当前时间，红包到期后页面会自动变成"已过期"
  const [now, setNow] = useState(getNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(getNow()), 1000);
    return () => clearInterval(timer); // 离开页面时停止计时
  }, []);

  // nextId 是下一个红包的编号，也就等于已经发出的红包总数
  const { data: nextId, error, refetch, isFetching } = useReadContract({
    address: RED_PACKET_ADDRESS,
    abi: RED_PACKET_ABI,
    functionName: "nextId",
    chainId: CHAIN.id,
  });

  // 所有红包的总金额、总份数和领取记录
  const { data: history } = usePacketHistory();

  // 监听合约的所有事件：任何人发、抢、退红包，都重新读取数据，不用手动刷新
  useWatchContractEvent({
    address: RED_PACKET_ADDRESS,
    abi: RED_PACKET_ABI,
    chainId: CHAIN.id,
    onLogs: () => {
      queryClient.invalidateQueries();
    },
  });

  // 读取失败，可以点"重试"
  if (error) {
    return (
      <div className="list-state">
        <p className="state-title" role="alert">读取红包失败</p>
        <p>请检查{NETWORK_NAME}能否连接、合约是否已部署。</p>
        <button type="button" className="secondary" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? "读取中" : "重试"}
        </button>
      </div>
    );
  }
  // 正在读取
  if (nextId === undefined) {
    return (
      <div className="list-state" role="status">
        <span className="spinner" aria-hidden="true" />
        <p>红包列表读取中</p>
      </div>
    );
  }
  // 还没有人发过红包
  if (nextId === 0n) {
    return (
      <div className="list-state">
        <span className="state-icon"><Icon name="packet" /></span>
        <p className="state-title">还没有红包</p>
        <a className="text-link" href="#create">发一个红包 <Icon name="arrow" /></a>
      </div>
    );
  }

  // 编号从 0 到 nextId - 1，倒过来排列
  const total = Number(nextId);
  const ids = Array.from({ length: total }, (_, i) => BigInt(total - 1 - i));

  return (
    <>
      <p className="packet-count">共 {nextId.toString()} 个红包 · 最新发出的在前</p>
      <ul className="packets">
        {/* key 里带上账户地址，切换账户后清空上一个账户的操作结果 */}
        {ids.map((id) => (
          <PacketCard
            key={`${user}-${id}`}
            id={id}
            user={user}
            now={now}
            history={history?.get(id)}
          />
        ))}
      </ul>
    </>
  );
}
