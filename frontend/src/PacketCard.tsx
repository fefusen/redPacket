import { useEffect } from "react";
import { useAddRecentTransaction } from "@rainbow-me/rainbowkit";
import { useQueryClient } from "@tanstack/react-query";
import { BaseError, parseEventLogs, type Address } from "viem";
import {
  useReadContract,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { CHAIN } from "./chain";
import { RED_PACKET_ABI, RED_PACKET_ADDRESS } from "./contract";
import { formatAmount, shortAddress } from "./format";
import { Icon } from "./Icon";
import { findLuckiest, type PacketHistory } from "./usePacketHistory";

// 读写合约时都要用到的公共参数
const contract = {
  address: RED_PACKET_ADDRESS,
  abi: RED_PACKET_ABI,
  chainId: CHAIN.id,
} as const;

type PacketCardProps = {
  id: bigint; // 红包编号
  user: Address; // 当前连接的账户
  now: number; // 当前时间（秒），用来判断是否过期
  history?: PacketHistory; // 总金额、总份数和领取记录，读取完成前为空
};

// 比较两个地址是否相同。地址的大小写可能不一致，所以先统一成小写
const isSameAddress = (a: Address, b: Address) =>
  a.toLowerCase() === b.toLowerCase();

// 单个红包：显示信息，并提供"抢红包"和"取回余额"按钮
export function PacketCard({ id, user, now, history }: PacketCardProps) {
  const queryClient = useQueryClient();
  // 把交易加到 RainbowKit 账户弹窗的"最近交易"里
  const addRecentTransaction = useAddRecentTransaction();

  // 读取红包信息
  const { data: packet, error: packetError } = useReadContract({
    ...contract,
    functionName: "redPackets",
    args: [id],
  });
  // 读取当前账户有没有领过这个红包
  const { data: hasReceived, error: receivedError } = useReadContract({
    ...contract,
    functionName: "redPacketReceived",
    args: [id, user],
  });

  // 发起交易，并等待上链
  const write = useWriteContract({
    mutation: {
      onSuccess: (hash, { functionName }) => {
        const action = functionName === "receiveRedPacket" ? "领取红包" : "取回红包余额";
        addRecentTransaction({ hash, description: `${action} #${id}`, confirmations: 1 });
      },
    },
  });
  const receipt = useWaitForTransactionReceipt({
    hash: write.data,
    chainId: CHAIN.id,
  });

  // 交易成功后，重新读取余额和红包信息
  useEffect(() => {
    if (!receipt.isSuccess) return;
    queryClient.invalidateQueries();
    // 公共节点的数据可能会晚一点更新，所以 15 秒后再读一次
    const timer = setTimeout(() => queryClient.invalidateQueries(), 15_000);
    return () => clearTimeout(timer);
  }, [receipt.isSuccess, queryClient]);

  // 数据还没读到
  if (!packet || hasReceived === undefined) {
    const failed = packetError || receivedError;
    return (
      <li className="packet-placeholder" role={failed ? "alert" : "status"}>
        红包 #{id.toString()} {failed ? "读取失败" : "读取中"}
      </li>
    );
  }

  // 返回值的顺序和合约里 RedPacketInfo 结构体的字段顺序一致
  const [sender, remainingAmount, remainingCount, isEqual, deadline] = packet;

  const isExpired = BigInt(now) > deadline;
  const isEmpty = remainingCount === 0n; // 全部领完
  const isRefunded = !isEmpty && remainingAmount === 0n; // 还有份数但没有钱，说明已退款
  const isSender = isSameAddress(sender, user);

  // 刚刚成功的操作：抢红包或退款。成功后马上隐藏对应的按钮，不用等节点更新数据
  const justDone = receipt.isSuccess ? write.variables?.functionName : undefined;

  const canReceive = !isExpired && !isEmpty && !isRefunded && !hasReceived && justDone !== "receiveRedPacket";
  // 和合约的退款条件一致：本人、已过期、还有余额
  const canRefund =
    isSender && isExpired && remainingAmount > 0n && justDone !== "refundRedPackets";

  // 当前状态的文字说明
  let status = "可以领取";
  if (isRefunded) status = "已退款";
  else if (isEmpty) status = "已领完";
  else if (isExpired) status = "已过期";
  else if (hasReceived) status = "你已领取";

  // 抢红包。注意这里没有传 value：领取时不需要付钱
  function handleReceive() {
    write.writeContract({ ...contract, functionName: "receiveRedPacket", args: [id] });
  }

  // 过期后，发红包的人取回没领完的钱
  function handleRefund() {
    write.writeContract({ ...contract, functionName: "refundRedPackets", args: [id] });
  }

  // 领取记录
  const claims = history?.claims ?? [];
  // 我抢到的金额
  const myClaim = claims.find((claim) => isSameAddress(claim.user, user));
  // 手气最佳：只有随机红包才有，而且要等全部领完才能确定
  const luckiest = !isEqual && isEmpty ? findLuckiest(claims) : undefined;

  // 退款成功后，从交易日志里取出退回的金额
  const refunded = parseEventLogs({
    abi: RED_PACKET_ABI,
    eventName: "PacketRefund",
    logs: receipt.data?.logs ?? [],
  })[0]?.args.amount;

  const error = write.error ?? receipt.error;
  // 等待用户确认或等待上链时，禁用按钮，防止重复提交
  const isBusy = write.isPending || receipt.isLoading;
  const busyLabel = write.isPending ? "请在钱包中确认" : "等待上链";

  return (
    <li className="packet">
      {/* 顶部：类型、编号、发送人和状态 */}
      <div className="packet-top">
        <div className="packet-identity">
          <span className="packet-icon"><Icon name={isEqual ? "equal" : "spark"} /></span>
          <div>
            <h3>{isEqual ? "等额红包" : "拼手气红包"} <span>#{id.toString()}</span></h3>
            <p className="packet-sender" title={sender}>{shortAddress(sender)}{isSender && "（你）"} 发出</p>
          </div>
        </div>
        <span className={canReceive ? "status status-open" : "status"}>{status}</span>
      </div>

      <div className="detail">
        {/* 金额和"抢红包"按钮。历史记录还没读到时，先显示剩余金额 */}
        <div className="packet-amount-row">
          <div>
            <p className="mini-label">{history ? "红包总金额" : "剩余金额"}</p>
            <p className="packet-amount">{formatAmount(history?.totalAmount ?? remainingAmount)} <span>ETH</span></p>
          </div>
          {canReceive && (
            <button className="primary grab" type="button" onClick={handleReceive} disabled={isBusy}>
              {isBusy ? <span className="spinner" aria-hidden="true" /> : <Icon name="packet" />}
              {isBusy ? busyLabel : "抢红包"}
            </button>
          )}
        </div>

        {/* 领取进度 */}
        <div className="packet-progress">
          <div className="packet-meta">
            <span>{history ? `已领 ${claims.length} / ${history.totalCount} 份` : `剩余 ${remainingCount} 份`}</span>
            <span>剩余 {formatAmount(remainingAmount)} ETH</span>
          </div>
          {history && <progress value={claims.length} max={Number(history.totalCount)} aria-label="领取进度" />}
        </div>

        {/* 合约里的时间是秒，JavaScript 的 Date 需要毫秒，所以乘以 1000 */}
        <p className="deadline">
          <Icon name="clock" />
          {new Date(Number(deadline) * 1000).toLocaleString("zh-CN")} 到期
        </p>

        {myClaim && (
          <p className="my-claim">你抢到 {formatAmount(myClaim.amount)} ETH</p>
        )}

        {/* 领取记录。每个地址只能领一次，所以可以用地址当 key */}
        {claims.length > 0 && (
          <div className="claim-history">
            <h3>领取记录</h3>
            <ul className="claims">
              {claims.map((claim) => (
                <li key={claim.user}>
                  <span title={claim.user}>
                    {shortAddress(claim.user)}
                    {isSameAddress(claim.user, user) && "（你）"}
                  </span>
                  {claim === luckiest && <span className="lucky">手气最佳</span>}
                  <span className="claim-amount">
                    {formatAmount(claim.amount)} ETH
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 过期后，只有发红包的人能看到这个按钮 */}
        {canRefund && (
          <button className="secondary" type="button" onClick={handleRefund} disabled={isBusy}>
            {isBusy ? busyLabel : "取回余额"}
          </button>
        )}

        {/* 操作结果 */}
        {refunded !== undefined && (
          <p className="success" role="status">已取回 {formatAmount(refunded)} ETH</p>
        )}
        {error && (
          <p className="alert" role="alert">
            操作失败：
            {error instanceof BaseError ? error.shortMessage : error.message}
          </p>
        )}
      </div>
    </li>
  );
}
