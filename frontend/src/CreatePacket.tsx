import { useEffect, useState, type FormEvent } from "react";
import { useAddRecentTransaction } from "@rainbow-me/rainbowkit";
import { useQueryClient } from "@tanstack/react-query";
import { BaseError, parseEther, parseEventLogs } from "viem";
import { useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { hardhat } from "wagmi/chains";
import { RED_PACKET_ABI, RED_PACKET_ADDRESS } from "./contract";
import { Icon } from "./Icon";

// 把用户输入的 ETH 金额换算成 wei，格式不对时返回 null
function toWei(text: string): bigint | null {
  // 只允许普通数字，最多 18 位小数（1 ETH = 10^18 wei）
  if (!/^\d+(\.\d{1,18})?$/.test(text)) return null;
  return parseEther(text);
}

type CreatePacketProps = {
  enabled: boolean; // 钱包已连接且网络正确，才能发红包
  walletLabel: string; // 不能发红包时，按钮上显示的文字，例如"连接钱包"
  walletAction?: () => void; // 不能发红包时，点击按钮执行的操作
  walletPending: boolean; // 钱包正在初始化或切换网络
};

// 发红包表单
export function CreatePacket({ enabled, walletLabel, walletAction, walletPending }: CreatePacketProps) {
  // 表单内容。输入框的值先按字符串保存，提交时再转换，避免小数丢失精度
  const [amount, setAmount] = useState("0.01"); // 总金额，单位 ETH
  const [count, setCount] = useState("2"); // 份数
  const [minutes, setMinutes] = useState("60"); // 有效时间，单位分钟
  const [isEqual, setIsEqual] = useState(false); // true 等额，false 随机
  const [formError, setFormError] = useState(""); // 输入有误时的提示

  const queryClient = useQueryClient();
  // 把交易加到 RainbowKit 账户弹窗的"最近交易"里
  const addRecentTransaction = useAddRecentTransaction();

  // 第一步：发起交易，MetaMask 会弹窗让用户确认
  const write = useWriteContract({
    mutation: {
      onSuccess: (hash) => addRecentTransaction({ hash, description: "发红包", confirmations: 1 }),
    },
  });

  // 第二步：拿到交易哈希后，等待交易被打包上链
  const receipt = useWaitForTransactionReceipt({
    hash: write.data,
    chainId: hardhat.id,
  });

  // 交易成功后，让余额等链上数据重新读取
  useEffect(() => {
    if (receipt.isSuccess) queryClient.invalidateQueries();
  }, [receipt.isSuccess, queryClient]);

  // 从交易日志里找到 PacketCreated 事件，取出新红包的编号
  const createdId = receipt.data
    ? parseEventLogs({
        abi: RED_PACKET_ABI,
        eventName: "PacketCreated",
        logs: receipt.data.logs,
      })[0]?.args.id
    : undefined;

  function handleSubmit(event: FormEvent) {
    event.preventDefault(); // 阻止表单默认的刷新页面
    if (!enabled || isBusy) return;

    // 先在页面上检查输入，避免发出一笔注定失败的交易
    const value = toWei(amount);
    if (value === null || value === 0n) {
      return setFormError("请输入正确的金额，例如 0.01");
    }
    if (!/^[1-9]\d*$/.test(count)) {
      return setFormError("份数必须是大于 0 的整数");
    }
    if (!/^[1-9]\d{0,6}$/.test(minutes)) {
      return setFormError("有效时间必须是大于 0 的整数（分钟）");
    }
    // 和合约里的 require(msg.value >= count) 保持一致
    if (value < BigInt(count)) {
      return setFormError("金额太小，不够分");
    }
    setFormError("");

    // Date.now() 是毫秒，合约里的时间是秒，所以要除以 1000
    const deadline = Math.floor(Date.now() / 1000) + Number(minutes) * 60;

    write.writeContract({
      address: RED_PACKET_ADDRESS,
      abi: RED_PACKET_ABI,
      functionName: "createRedPacket",
      args: [BigInt(count), isEqual, BigInt(deadline)],
      value, // 随交易转入合约的 ETH，只有发红包才需要
      chainId: hardhat.id,
    });
  }

  const error = write.error ?? receipt.error;
  // 等待用户确认或等待上链时，禁用按钮，防止重复提交
  const isBusy = write.isPending || receipt.isLoading;

  return (
    <form id="create" className="panel create-panel" onSubmit={handleSubmit} aria-labelledby="create-title">
      <div className="panel-heading">
        <span className="panel-icon"><Icon name="packet" /></span>
        <h2 id="create-title">发红包</h2>
      </div>

      {/* fieldset 禁用后，里面所有输入框都会一起禁用 */}
      <fieldset className="form-fields" disabled={!enabled || isBusy}>
        <fieldset className="type-field">
          <legend>红包类型</legend>
          <div className="type-options">
            <label>
              <input type="radio" name="packet-type" checked={!isEqual} onChange={() => setIsEqual(false)} />
              <span><Icon name="spark" />拼手气</span>
            </label>
            <label>
              <input type="radio" name="packet-type" checked={isEqual} onChange={() => setIsEqual(true)} />
              <span><Icon name="equal" />等额</span>
            </label>
          </div>
        </fieldset>

        <label className="field amount-field">
          <span>总金额</span>
          <span className="input-wrap">
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.trim())} />
            <span className="token-pill"><Icon name="eth" />ETH</span>
          </span>
        </label>

        <div className="field-row">
          <label className="field">
            <span>份数</span>
            <span className="input-wrap">
              <input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value.trim())} />
              <span className="input-unit">份</span>
            </span>
          </label>
          <label className="field">
            <span>有效时间</span>
            <span className="input-wrap">
              <input inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.trim())} />
              <span className="input-unit">分钟</span>
            </span>
          </label>
        </div>
      </fieldset>

      {/* 钱包准备好时是"发红包"，否则引导用户连接钱包或切换网络 */}
      {enabled ? (
        <button className="primary form-action" type="submit" disabled={isBusy}>
          {isBusy ? <span className="spinner" aria-hidden="true" /> : <Icon name="arrow" />}
          {write.isPending ? "请在钱包中确认" : receipt.isLoading ? "等待上链" : "发红包"}
        </button>
      ) : (
        <button className="primary form-action" type="button" onClick={walletAction} disabled={walletPending || !walletAction}>
          <Icon name="wallet" />
          {walletLabel}
        </button>
      )}

      {/* 提示信息 */}
      {formError && (
        <p className="alert" role="alert">
          {formError}
        </p>
      )}
      {error && (
        <p className="alert" role="alert">
          发送失败：
          {error instanceof BaseError ? error.shortMessage : error.message}
        </p>
      )}
      {createdId !== undefined && (
        <p className="success" role="status">红包 #{createdId.toString()} 已发送</p>
      )}
    </form>
  );
}
